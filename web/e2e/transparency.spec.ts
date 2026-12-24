import { APIRequestContext, Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  cleanAccounts,
  expectNoHorizontalScroll,
  instantTransparency,
  resetCash,
  restoreTransparency,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 015, US6 — Synthèse publique de transparence, en format mobile ET desktop : l'administrateur prépare la synthèse
 * de l'exercice, l'aperçoit, la publie en français ; la section apparaît sur /fr (et dans la navigation et le plan du
 * site), pas sur /ar ; il complète l'arabe et republie ; la section apparaît en arabe, de droite à gauche ; il dépublie,
 * tout disparaît. Le HTML rendu par le serveur ne contient aucune donnée nominative ni libellé d'opération (SC-003).
 * Les synthèses existantes de la base de développement sont restaurées à la fin.
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
let saved = '[]';

test.beforeAll(() => {
  saved = instantTransparency();
});

test.afterAll(() => {
  restoreTransparency(saved);
  resetCash();
  cleanAccounts();
});

async function api(page: Page, method: string, path: string, body?: unknown) {
  return page.evaluate(
    async ({ method, path, body }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await response.text();
      return { status: response.status, json: text ? JSON.parse(text) : null };
    },
    { method, path, body },
  );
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
  return page;
}

/** HTML rendu par le serveur, sans exécuter de script. */
async function serverHtml(
  request: APIRequestContext,
  path: string,
): Promise<{ status: number; html: string }> {
  const response = await request.get(`${SITE_URL}${path}`);
  return { status: response.status(), html: await response.text() };
}

test('préparer, prévisualiser, publier en FR, compléter l’arabe, republier, dépublier', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const admin = await newSession(browser, 'ADMIN');
  const wide = (test.info().project.use.viewport?.width ?? 0) >= 1024;

  // Une recette au libellé reconnaissable : elle ne doit jamais apparaître sur le site.
  const secret = `E2E Libellé secret ${randomUUID().slice(0, 8)}`;
  const account = await api(admin, 'POST', '/api/admin/cashbook/accounts', {
    name: `E2E Caisse ${randomUUID().slice(0, 6)}`,
    type: 'CASH',
    openingBalance: 0,
  });
  expect(account.status).toBe(201);
  const income = await api(admin, 'POST', '/api/admin/cashbook/transactions', {
    type: 'INCOME',
    date: today.toISOString().slice(0, 10),
    amount: 12345,
    accountId: account.json.id,
    categoryId: '00000000-0000-7013-8000-000000000001',
    label: secret,
  });
  expect(income.status).toBe(201);
  // Une dépense validée : sans elle, la part « directe » n'est pas affichée. La validation revient à un autre compte.
  const categories = (await api(admin, 'GET', '/api/admin/cashbook/categories')).json as {
    id: string;
    direction: string;
  }[];
  // Une dépense exige un justificatif : une image d'un pixel suffit ici.
  const receiptId = await admin.evaluate(async () => {
    const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const image = await new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!), 'image/png'));
    const form = new FormData();
    form.append('file', image, 'recu.png');
    const response = await fetch('/api/admin/cashbook/receipts', {
      method: 'POST',
      headers: { 'X-XSRF-TOKEN': xsrf },
      body: form,
    });
    return ((await response.json()) as { id: string }).id;
  });
  const expense = await api(admin, 'POST', '/api/admin/cashbook/transactions', {
    type: 'EXPENSE',
    date: today.toISOString().slice(0, 10),
    amount: 1000,
    accountId: account.json.id,
    categoryId: categories.find((c) => c.direction === 'EXPENSE')!.id,
    label: `${secret} dépense`,
    payee: 'Librairie [essai]',
    receiptId,
    confirmedWarnings: ['DUPLICATE', 'NEGATIVE_BALANCE'],
  });
  expect(expense.status).toBe(201);
  const validator = await newSession(browser, 'ADMIN');
  const validation = await api(validator, 'POST', `/api/admin/cashbook/transactions/${expense.json.id}/validate`, {
    version: expense.json.version,
    confirmedWarnings: ['NEGATIVE_BALANCE'],
  });
  expect(validation.status).toBe(200);
  await validator.context().close();
  // Point de départ connu : aucune synthèse publiée, tous exercices confondus (restaurées en fin de parcours).
  await api(admin, 'GET', `/api/admin/transparency/${YEAR}`);
  for (const status of (await api(admin, 'GET', '/api/admin/transparency')).json) {
    if (status.publishedAt) {
      const editor = await api(admin, 'GET', `/api/admin/transparency/${status.year}`);
      const done = await api(admin, 'POST', `/api/admin/transparency/${status.year}/unpublish`, {
        version: editor.json.draft.version,
      });
      expect(done.status).toBe(200);
    }
  }

  // Préparation.
  await admin.goto('/admin/reports');
  await admin.locator('#reports-transparency-edit').click();
  await expect(admin).toHaveURL(new RegExp(`/admin/reports/transparency/${YEAR}$`));
  await expect(admin.locator('#transparency-name-warning')).toBeVisible();
  if (!wide) {
    await expect(admin.getByRole('tab', { name: 'Réglages' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  }
  await verifyAccessibility(admin, 'Préparation de la synthèse');
  await expectNoHorizontalScroll(admin, 'Préparation de la synthèse');

  // Aperçu : la page du site s'ouvre avec le bandeau.
  const popup = admin.waitForEvent('popup');
  await admin.locator('#transparency-preview').click();
  const preview = await popup;
  await expect(preview.locator('#banner-preview')).toContainText('Aperçu — non publié');
  await expect(preview.locator('#transparency-title')).toBeVisible();
  await preview.close();

  // Publication en français seulement (arabe incomplet).
  await admin.locator('#transparency-publish').click();
  await expect(admin.getByText('Synthèse publiée en français.')).toBeVisible();
  let fr = await serverHtml(request, '/fr');
  expect(fr.html).toContain('id="transparency"');
  expect(fr.html).toContain('href="#transparency"');
  expect((await serverHtml(request, '/ar')).html).not.toContain('id="transparency"');
  expect((await serverHtml(request, '/ar/transparence')).status).toBe(404);
  const sitemap = async () => (await request.get(`${SITE_URL}/api/public/sitemap.xml`)).text();
  expect(await sitemap()).toContain('/fr/transparence');
  expect(await sitemap()).not.toContain('/ar/transparence');

  const site = await admin.context().newPage();
  await site.goto(`${SITE_URL}/fr#transparency`);
  await expect(site.locator('#transparency-direct')).toBeVisible();
  await verifyAccessibility(site, 'Section Transparence (FR)');
  await expectNoHorizontalScroll(site, 'Section Transparence (FR)');

  // Complétion de l'arabe, puis republication.
  if (!wide) {
    await admin.getByRole('tab', { name: 'Textes' }).click();
  }
  for (const [key, value] of [
    ['intro', 'حصيلة السنة {exercice}.'],
    ['directShare', 'من النفقات ذهبت مباشرة إلى التلاميذ.'],
    ['remaining', 'ما زالت متاحة.'],
    ['remainingNone', 'لا يتبقى أي مبلغ.'],
  ]) {
    await admin.locator(`#transparency-ar-${key}`).fill(value);
  }
  if (!wide) {
    await admin.getByRole('tab', { name: 'Réglages' }).click();
  }
  const groups = admin.locator('[id^="transparency-group-ar-"]');
  await expect(groups.first()).toBeVisible();
  for (let i = 0; i < (await groups.count()); i++) {
    await groups.nth(i).fill('مجموعة');
  }
  await admin.locator('#transparency-publish').click();
  await expect(admin.getByText('Synthèse publiée en français et en arabe')).toBeVisible();
  const ar = await serverHtml(request, '/ar');
  expect(ar.html).toContain('id="transparency"');
  await site.goto(`${SITE_URL}/ar#transparency`);
  await expect(site.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(site.locator('#transparency-title')).toContainText('أين تذهب الأموال');
  await verifyAccessibility(site, 'Section Transparence (AR)');
  await expectNoHorizontalScroll(site, 'Section Transparence (AR)');
  const page = await serverHtml(request, '/ar/transparence');
  expect(page.status).toBe(200);
  expect(await sitemap()).toContain('/ar/transparence');

  // Confidentialité du HTML serveur (SC-003) : ni libellé d'opération ni montant individuel.
  for (const path of ['/fr', '/ar', '/fr/transparence', '/ar/transparence']) {
    const { html } = await serverHtml(request, path);
    expect(html, path).not.toContain(secret);
    expect(html, path).not.toContain('e2e-');
  }

  // Carte de l'écran Rapports.
  await admin.goto('/admin/reports');
  await expect(admin.locator('#reports-transparency-pill')).toContainText('Publié');
  await expect(admin.locator('#reports-transparency-state')).toContainText(
    'en français et en arabe',
  );

  // Dépublication : la section, le lien et la page disparaissent.
  await admin.locator('#reports-transparency-edit').click();
  await admin.locator('#transparency-unpublish').click();
  await expect(admin.getByText('Synthèse retirée du site')).toBeVisible();
  fr = await serverHtml(request, '/fr');
  expect(fr.html).not.toContain('id="transparency"');
  expect(fr.html).not.toContain('href="#transparency"');
  expect((await serverHtml(request, '/fr/transparence')).status).toBe(404);
  expect(await sitemap()).not.toContain('/transparence');
});
