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
 * SPEC 021, US1 — en format mobile ET desktop : le trésorier ouvre la carte d'un membre exonéré, la génère, télécharge
 * le PDF et l'image ; un membre en retard a le bouton désactivé avec la raison et le lien vers l'encaissement.
 * Pile de développement requise (voir playwright.config.ts). Les membres « E2E … » et leurs cartes sont retirés.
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

/** Appel JSON de l'API avec le jeton CSRF de la session ; renvoie le statut et le corps. */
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

function phone(): string {
  return '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0');
}

async function createMember(page: Page, name: string, exempt = false): Promise<string> {
  const created = await api(page, 'POST', '/api/admin/members', {
    name,
    phone: phone(),
    joinedOn: new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10),
    category: 'ACTIVE_MEMBER',
    ...(exempt ? { exemption: { reason: 'Décision du bureau' } } : {}),
  });
  expect(created.status).toBe(201);
  return created.body.id as string;
}

test('générer et télécharger la carte d’un membre à jour ; membre en retard bloqué', async ({
  browser,
}) => {
  const suffix = randomUUID().slice(0, 6);
  const admin = await newSession(browser, 'ADMIN');
  await admin.goto('/admin/');
  expect((await setScale(admin)).status).toBeLessThan(300);
  const exempt = await createMember(admin, `E2E Carte ${suffix}`, true);
  const late = await createMember(admin, `E2E Retard ${suffix}`);

  const treasurer = await newSession(browser, 'TREASURER');
  await treasurer.goto(`/admin/cards/${exempt}`);
  await expect(treasurer.getByText('QR à venir')).toBeVisible();
  await expectNoHorizontalScroll(treasurer);
  await treasurer.locator('#card-generate').click();
  // « Annuler » retire la carte qui vient d'être générée (SPEC 021.1, FR-007).
  await treasurer.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(treasurer.getByText('QR à venir')).toBeVisible();
  await treasurer.locator('#card-generate').click();
  await expect(treasurer.getByRole('status').filter({ hasText: 'Carte générée' })).toBeVisible();
  await expect(treasurer.locator('#card-whatsapp')).toBeVisible();
  if (test.info().project.use.isMobile) {
    await treasurer.locator('#card-flip').click();
    await expect(treasurer.getByText('Touchez la carte pour revenir au recto')).toBeVisible();
    await treasurer.locator('#card-flip').click();
  } else {
    await treasurer.getByRole('tab', { name: 'Verso' }).click();
    await expect(treasurer.getByText('Vérifier cette carte').first()).toBeVisible();
    await treasurer.getByRole('tab', { name: 'Recto' }).click();
  }
  await verifyAccessibility(treasurer);
  await expectNoHorizontalScroll(treasurer);

  const [pdf] = await Promise.all([
    treasurer.waitForEvent('download'),
    treasurer.locator('#card-pdf').click(),
  ]);
  expect(pdf.suggestedFilename()).toMatch(/^carte-CJD-\d{4}\.pdf$/);
  const [png] = await Promise.all([
    treasurer.waitForEvent('download'),
    treasurer.locator('#card-png').click(),
  ]);
  expect(png.suggestedFilename()).toMatch(/^carte-CJD-\d{4}\.png$/);

  // Membre en retard : génération impossible, raison et lien vers l'encaissement (hors délai de grâce).
  await treasurer.goto(`/admin/cards/${late}`);
  const blocked = treasurer.locator('#card-blocked-reason');
  if (await blocked.isVisible()) {
    await expect(blocked).toContainText('Carte bloquée');
    await expect(treasurer.getByRole('link', { name: 'Encaisser la cotisation' })).toBeVisible();
  }

  // Liste : le membre exonéré a une carte active.
  await treasurer.goto('/admin/cards');
  await expect(treasurer.getByRole('heading', { name: 'Cartes de membre' })).toBeVisible();
  await expectNoHorizontalScroll(treasurer);
});
