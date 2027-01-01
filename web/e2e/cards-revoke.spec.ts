import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  expectNoHorizontalScroll,
  readDueScale,
  resetMembers,
  restoreDueScale,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 021, US4 et US5 — en format mobile ET desktop : le trésorier réémet une carte (l'ancienne affiche « remplacée »)
 * mais ne voit pas « Révoquer » ; l'administrateur révoque avec un motif et le scan affiche « révoquée ».
 * Pile de développement requise. Les membres « E2E … » et leurs cartes sont retirés.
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

async function session(browser: Browser, role: 'ADMIN' | 'TREASURER' | 'EDITOR'): Promise<Page> {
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
  await page.goto('/admin/');
  return page;
}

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

/** Barème de l'exercice à 500 MRU ; si un barème existe déjà, sa version est requise (verrou optimiste). */
async function setScale(page: Page) {
  const current = await api(page, 'GET', `/api/admin/dues/scales/${YEAR}`);
  return api(page, 'PUT', `/api/admin/dues/scales/${YEAR}`, {
    amounts: { STUDENT: 500, ACTIVE_MEMBER: 500, BOARD: 500, SUPPORTER: 500 },
    version: current.body.version,
  });
}

test('réémettre (trésorier), révoquer (administrateur) ; menu masqué pour l’éditeur', async ({
  browser,
  request,
}) => {
  const admin = await session(browser, 'ADMIN');
  expect((await setScale(admin)).status).toBeLessThan(300);
  const member = await api(admin, 'POST', '/api/admin/members', {
    name: `E2E Révoc ${randomUUID().slice(0, 6)}`,
    phone: '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0'),
    joinedOn: new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10),
    category: 'ACTIVE_MEMBER',
    exemption: { reason: 'Décision du bureau' },
  });
  const id = member.body.id as string;
  const first = await api(admin, 'POST', `/api/admin/members/${id}/cards`);
  expect(first.status).toBe(201);
  const firstCode = (first.body.verificationCode as string).replace(/-/g, '');

  const treasurer = await session(browser, 'TREASURER');
  await treasurer.goto(`/admin/cards/${id}`);
  await expect(treasurer.locator('#card-revoke')).toHaveCount(0);
  await treasurer.locator('#card-reissue').click();
  await treasurer.locator('#card-confirm').click();
  await expect(treasurer.getByText('Nouvelle carte émise')).toBeVisible();
  const replaced = await request.get(`${SITE_URL}/api/public/cards/${firstCode}`);
  expect((await replaced.json()).status).toBe('REPLACED');

  await admin.goto(`/admin/cards/${id}`);
  await admin.locator('#card-revoke').click();
  await admin.locator('#card-revoke-note').fill('Perdue au marché');
  await verifyAccessibility(admin);
  await admin.locator('#card-confirm').click();
  await expect(admin.getByText('Carte révoquée, action inscrite au journal')).toBeVisible();
  await expect(admin.getByText('Perdue au marché')).toBeVisible();
  await expectNoHorizontalScroll(admin);

  const editor = await session(browser, 'EDITOR');
  await expect(editor.getByRole('link', { name: 'Cartes de membre' })).toHaveCount(0);
});
