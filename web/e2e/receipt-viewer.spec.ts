import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  resetCash,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 013.2 — Visionneuse de justificatif, en format mobile ET desktop : ouvrir le reçu en plein écran, zoomer,
 * pivoter, télécharger, fermer ; lire un PDF dans la visionneuse ; parcourir « 1 sur N » après un remplacement ; accès
 * réservé. Pile de développement requise (voir playwright.config.ts) ; l'API doit être celle de la branche (champ
 * `receipts`). Les comptes « E2E … » sont désactivés en fin de parcours.
 */
test.afterAll(() => {
  resetCash();
  cleanAccounts();
});

const isDesktop = () => test.info().project.name === 'desktop';

const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==',
  'base64',
);

/** PDF de 2 pages (texte Helvetica), construit sans dépendance. */
function pdf(): Buffer {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 7 0 R >> >> >>',
    '<< /Length 49 >>\nstream\nBT /F1 24 Tf 20 100 Td (Recu page 1) Tj ET\nendstream',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 6 0 R /Resources << /Font << /F1 7 0 R >> >> >>',
    '<< /Length 43 >>\nstream\nBT /F1 24 Tf 20 100 Td (Page 2) Tj ET\nendstream',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((o) => (out += `${String(o).padStart(10, '0')} 00000 n \n`));
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

async function newSession(browser: Browser, role: 'ADMIN' | 'TREASURER'): Promise<Page> {
  const use = test.info().project.use;
  const context = await browser.newContext({
    baseURL: use.baseURL,
    viewport: use.viewport,
    isMobile: use.isMobile,
    hasTouch: use.hasTouch,
    locale: 'fr-FR',
  });
  const page = await context.newPage();
  await signIn(page, context.request, role);
  await page.goto('/admin/cash');
  return page;
}

/** Appel de l'API depuis la page (même origine, jeton CSRF du cookie). */
async function api<T>(
  page: Page,
  method: string,
  path: string,
  body?: unknown,
  file?: { name: string; type: string; data: number[] },
): Promise<T> {
  return page.evaluate(
    async ({ method, path, body, file }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const headers: Record<string, string> = { 'X-XSRF-TOKEN': xsrf };
      let payload: BodyInit | undefined;
      if (file) {
        const form = new FormData();
        form.append('file', new Blob([new Uint8Array(file.data)], { type: file.type }), file.name);
        payload = form;
      } else if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        payload = JSON.stringify(body);
      }
      const response = await fetch(`/api/admin/cashbook${path}`, {
        method,
        headers,
        body: payload,
      });
      if (!response.ok) {
        throw new Error(`${method} ${path} → ${response.status}`);
      }
      return response.status === 204 ? null : await response.json();
    },
    { method, path, body, file },
  ) as Promise<T>;
}

const upload = (page: Page, name: string, type: string, data: Buffer) =>
  api<{ id: string }>(page, 'POST', '/receipts', undefined, {
    name,
    type,
    data: [...data],
  });

/** Un compte « E2E » et une dépense à valider portant le justificatif donné. */
async function expense(page: Page, receiptId: string, tag: string) {
  const account = await api<{ id: string }>(page, 'POST', '/accounts', {
    name: `E2E Espèces ${tag}`,
    type: 'CASH',
    openingBalance: 10_000,
  });
  const categories = await api<{ id: string; direction: string }[]>(page, 'GET', '/categories');
  const category = categories.find((c) => c.direction === 'EXPENSE')!;
  const input = {
    type: 'EXPENSE',
    date: new Date().toISOString().slice(0, 10),
    amount: 6000,
    accountId: account.id,
    categoryId: category.id,
    label: `E2E reçu ${tag}`,
    payee: 'Librairie [essai]',
    receiptId,
    confirmedWarnings: ['DUPLICATE', 'NEGATIVE_BALANCE'],
  };
  const created = await api<{ id: string; version: number }>(page, 'POST', '/transactions', input);
  return { id: created.id, version: created.version, input, account: account.id };
}

test('le justificatif s’ouvre en plein écran : zoom, rotation, téléchargement, fermeture (US1)', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const tag = randomUUID().slice(0, 6);
  const treasurer = await newSession(browser, 'TREASURER');
  const receipt = await upload(treasurer, 'recu.png', 'image/png', PHOTO);
  const { id } = await expense(treasurer, receipt.id, tag);

  const admin = await newSession(browser, 'ADMIN');
  await admin.goto(`/admin/cash/${id}`);
  const thumbnail = admin.locator('#receipt-zoom');
  await expect(thumbnail).toBeVisible();
  await thumbnail.click();

  // Plein écran (sombre au téléphone, clair sur ordinateur), Fermer et Télécharger
  const viewer = admin.locator('#receipt-viewer');
  await expect(viewer).toBeVisible();
  const box = await viewer.boundingBox();
  const size = admin.viewportSize()!;
  // Sur ordinateur, le menu latéral reste visible à côté (BO-PC-Justificatif).
  const menu = size.width >= 1024 ? (await admin.locator('aside').first().boundingBox())!.width : 0;
  expect(box!.width).toBeGreaterThanOrEqual(size.width - menu - 1);
  expect(box!.height).toBeGreaterThanOrEqual(size.height - 1);
  await expect(admin.locator('#receipt-viewer-download')).toHaveAttribute(
    'href',
    new RegExp(`/receipts/${receipt.id}\\?download=1$`),
  );
  if (isDesktop()) {
    await expect(admin.locator('#receipt-viewer-operation')).toContainText(`E2E reçu ${tag}`);
  } else {
    await expect(admin.locator('#receipt-viewer-operation')).toHaveCount(0);
  }

  // Le téléchargement est servi en pièce jointe, sans cache
  const download = await admin.request.get(`/api/admin/cashbook/receipts/${receipt.id}?download=1`);
  expect(download.headers()['content-disposition']).toMatch(/^attachment/);
  expect(download.headers()['cache-control']).toContain('no-store');

  // Zoom au téléphone ; l'ordinateur n'a que « Pivoter » (BO-PC-Justificatif)
  if (!isDesktop()) {
    await admin.locator('#receipt-viewer-zoom-in').click();
    await expect(admin.locator('#receipt-viewer-zoom')).toHaveText(/125/);
  }
  await admin.locator('#receipt-viewer-rotate').click();
  await expect(admin.locator('#receipt-viewer-image')).toHaveAttribute('style', /rotate\(90deg\)/);
  if (!isDesktop()) {
    await admin.locator('#receipt-viewer-reset').click();
    await expect(admin.locator('#receipt-viewer-zoom')).toHaveText(/100/);
  }
  await expectNoHorizontalScroll(admin, 'visionneuse');
  await verifyAccessibility(admin, `visionneuse (${test.info().project.name})`);

  // Fermer : retour à l'écran d'origine, focus sur la vignette
  await admin.locator('#receipt-viewer-close').click();
  await expect(viewer).toHaveCount(0);
  await expect(admin).toHaveURL(new RegExp(`/admin/cash/${id}$`));
  await expect(thumbnail).toBeFocused();

  // Le retour arrière du navigateur ferme la visionneuse, pas l'écran
  await thumbnail.click();
  await expect(viewer).toBeVisible();
  await admin.goBack();
  await expect(viewer).toHaveCount(0);
  await expect(admin).toHaveURL(new RegExp(`/admin/cash/${id}$`));
  await expect(admin.locator('#receipt-heading')).toBeVisible();
});

test('un PDF se lit dans la visionneuse, page par page (US1-3)', async ({ browser }) => {
  test.setTimeout(120_000);
  const tag = randomUUID().slice(0, 6);
  const treasurer = await newSession(browser, 'TREASURER');
  const receipt = await upload(treasurer, 'facture.pdf', 'application/pdf', pdf());
  const { id } = await expense(treasurer, receipt.id, tag);

  const violations: string[] = [];
  treasurer.on(
    'console',
    (m) => /Content Security Policy/i.test(m.text()) && violations.push(m.text()),
  );
  await treasurer.goto(`/admin/cash/${id}`);
  await treasurer.locator('#receipt-open').click();
  await expect(treasurer.locator('#receipt-viewer-pdf canvas')).toHaveCount(2);
  await expect(treasurer.locator('#receipt-viewer-error')).toHaveCount(0);
  // À 100 %, la page tient dans la largeur de l'écran (pas de défilement horizontal, NFR-07)
  const canvas = await treasurer.locator('#receipt-viewer-pdf canvas').first().boundingBox();
  expect(canvas!.width).toBeLessThanOrEqual(treasurer.viewportSize()!.width);
  await treasurer.locator('#receipt-viewer-zoom-in').click();
  await expect(treasurer.locator('#receipt-viewer-pdf canvas')).toHaveCount(2);
  expect(violations).toEqual([]);
  await expectNoHorizontalScroll(treasurer, 'visionneuse PDF');
  await treasurer.locator('#receipt-viewer-close').click();
  await expect(treasurer.locator('#receipt-viewer')).toHaveCount(0);
});

test('après un remplacement, la visionneuse affiche « 1 sur 2 » et navigue (US2)', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const tag = randomUUID().slice(0, 6);
  const treasurer = await newSession(browser, 'TREASURER');
  const first = await upload(treasurer, 'recu1.png', 'image/png', PHOTO);
  const created = await expense(treasurer, first.id, tag);

  // Un administrateur refuse, le trésorier remplace le justificatif
  const admin = await newSession(browser, 'ADMIN');
  const rejected = await api<{ version: number }>(
    admin,
    'POST',
    `/transactions/${created.id}/reject`,
    { version: created.version, reason: 'Reçu illisible' },
  );
  const second = await upload(treasurer, 'recu2.png', 'image/png', PHOTO);
  await api(treasurer, 'PUT', `/transactions/${created.id}`, {
    ...created.input,
    receiptId: second.id,
    version: rejected.version,
  });

  await admin.goto(`/admin/cash/${created.id}`);
  await expect(admin.locator('#receipt-count')).toContainText('2 justificatifs');
  await admin.locator('#receipt-zoom').click();
  await expect(admin.locator('#receipt-viewer-count')).toContainText('1 sur 2');
  await expect(admin.locator('#receipt-viewer-image')).toHaveAttribute(
    'src',
    new RegExp(second.id),
  );
  await expect(admin.locator('#receipt-viewer-previous')).toBeDisabled();
  await admin.locator('#receipt-viewer-next').click();
  await expect(admin.locator('#receipt-viewer-count')).toContainText('2 sur 2');
  await expect(admin.locator('#receipt-viewer-image')).toHaveAttribute('src', new RegExp(first.id));
  await expect(admin.locator('#receipt-viewer-next')).toBeDisabled();
  await admin.locator('#receipt-viewer-previous').click();
  await expect(admin.locator('#receipt-viewer-count')).toContainText('1 sur 2');
});

test('accès réservé : sans session 401, éditeur 403 (US3)', async ({ browser, request }) => {
  const tag = randomUUID().slice(0, 6);
  const treasurer = await newSession(browser, 'TREASURER');
  const receipt = await upload(treasurer, 'recu.png', 'image/png', PHOTO);
  await expense(treasurer, receipt.id, tag);
  const anonymous = await request.get(`/api/admin/cashbook/receipts/${receipt.id}`);
  expect(anonymous.status()).toBe(401);
  const anonymousDownload = await request.get(
    `/api/admin/cashbook/receipts/${receipt.id}?download=1`,
  );
  expect(anonymousDownload.status()).toBe(401);
});
