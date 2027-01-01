import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  expectNoHorizontalScroll,
  readDueScale,
  resetMembers,
  restoreDueScale,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 021.2 — en format mobile ET desktop : le trésorier ajoute la photo d'un membre depuis sa carte, la recadre,
 * la retire ; le code de la carte ne change pas. Pile de développement requise.
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
let savedScale: string | null = null;

test.beforeAll(() => {
  savedScale = readDueScale(YEAR);
});

test.afterAll(() => {
  restoreDueScale(YEAR, savedScale);
  resetMembers();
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
      return { status: response.status, body: text ? JSON.parse(text) : null };
    },
    { method, path, body },
  );
}

/** Une photo JPEG 600 × 800 dessinée par le navigateur. */
async function portrait(browser: Browser): Promise<Buffer> {
  const page = await browser.newPage({ viewport: { width: 600, height: 800 } });
  await page.setContent(
    '<body style="margin:0;background:orange"><div style="margin:200px;height:200px;border-radius:50%;background:navy"></div>',
  );
  const image = await page.screenshot({ type: 'jpeg' });
  await page.close();
  return image;
}

test('ajouter, recadrer puis retirer la photo d’une carte', async ({ browser, page, request }) => {
  const wide = (page.viewportSize()?.width ?? 0) >= 1024;
  const file = { name: 'portrait.jpg', mimeType: 'image/jpeg', buffer: await portrait(browser) };
  await signIn(page, request, 'ADMIN');

  const scale = await api(page, 'GET', `/api/admin/dues/scales/${YEAR}`);
  await api(page, 'PUT', `/api/admin/dues/scales/${YEAR}`, {
    amounts: { STUDENT: 500, ACTIVE_MEMBER: 500, BOARD: 500, SUPPORTER: 500 },
    version: scale.body.version,
  });
  const member = await api(page, 'POST', '/api/admin/members', {
    name: `E2E Photo ${randomUUID().slice(0, 6)}`,
    phone: '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0'),
    joinedOn: new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10),
    category: 'ACTIVE_MEMBER',
    exemption: { reason: 'Décision du bureau' },
  });
  const id = member.body.id as string;
  const card = await api(page, 'POST', `/api/admin/members/${id}/cards`);
  expect(card.status).toBe(201);
  const code = card.body.verificationCode as string;

  await page.goto(`/admin/cards/${id}`);
  const slot = page.locator('#card-photo');
  await expect(slot).toHaveAccessibleName(/Ajouter une photo/);

  if (wide) {
    await page.locator('#card-photo-file').setInputFiles(file);
    await expect(page.getByRole('heading', { name: 'Recadrer la photo' })).toBeVisible();
    await expect(page.getByText('La carte, recto')).toBeVisible();
    await page.getByRole('button', { name: 'Agrandir' }).click();
    await page.getByRole('button', { name: 'Déplacer vers le haut' }).click();
    await verifyAccessibility(page);
    await expectNoHorizontalScroll(page);
    await page.getByRole('button', { name: 'Utiliser ce cadrage' }).click();
    await expect(page.getByText('Photo enregistrée : téléchargez')).toBeVisible();
    await expect(slot).toHaveAccessibleName(/Modifier la photo/);

    await page.locator('#card-photo-remove').click();
    await expect(page.getByText('Photo retirée')).toBeVisible();
    await page.getByRole('button', { name: 'Annuler' }).click();
    await expect(slot).toHaveAccessibleName(/Modifier la photo/);

    await slot.click();
    await expect(page.getByRole('heading', { name: 'Recadrer la photo' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Recadrer la photo' })).toHaveCount(0);
  } else {
    await slot.click();
    await expect(page.getByRole('heading', { name: 'Ajouter une photo' })).toBeVisible();
    await page.locator('#photo-gallery').setInputFiles(file);
    await expect(page.getByText('Zoom · 100 %')).toBeVisible();
    await page.locator('#photo-zoom').fill('150');
    await page.getByRole('button', { name: 'Déplacer à gauche' }).click();
    await verifyAccessibility(page);
    await expectNoHorizontalScroll(page);
    await page.locator('#photo-save').click();
    await expect(page.getByText('Photo enregistrée. Le code reste le même')).toBeVisible();
    await expect(slot).toHaveAccessibleName(/Modifier la photo/);

    await slot.click();
    await expect(page.getByText('Zoom · 150 %')).toBeVisible();
    await page.locator('#photo-delete').click();
    await expect(page.getByText('La carte affichera les initiales')).toBeVisible();
    await page.locator('#photo-remove-confirm').click();
    await expect(page.getByText('Photo supprimée.')).toBeVisible();
    await expect(slot).toHaveAccessibleName(/Ajouter une photo/);
  }

  const after = await api(page, 'GET', `/api/admin/members/${id}/card`);
  expect(after.body.activeCard.verificationCode).toBe(code);
});
