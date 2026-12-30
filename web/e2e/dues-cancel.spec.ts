import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  readDueScale,
  resetCash,
  resetMembers,
  restoreDueScale,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 022, quickstart 7 et 9, en format mobile ET desktop : l'administrateur annule un paiement depuis la fiche (mois
 * de nouveau dus au même prix, reçu gardé, numéro suivant non réutilisé) ; le suivi, les rapports et le tableau de bord
 * affichent les mêmes compteurs (FR-012).
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
let saved: string | null = null;

test.beforeAll(() => {
  saved = readDueScale(YEAR);
  restoreDueScale(YEAR, '500;0;ACTIVE_MEMBER=500');
});

test.afterAll(() => {
  restoreDueScale(YEAR, saved);
  resetMembers();
  resetCash();
  cleanAccounts();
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

async function post(page: Page, url: string, body: object): Promise<any> {
  const result = await page.evaluate(
    async ({ url, body }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: JSON.stringify(body),
      });
      return { status: response.status, json: await response.json() };
    },
    { url, body },
  );
  expect(result.status, JSON.stringify(result.json)).toBe(201);
  return result.json;
}

test('annuler un paiement, puis retrouver les mêmes compteurs partout', async ({ browser }) => {
  const page = await newSession(browser, 'ADMIN');
  const suffix = randomUUID().slice(0, 6);
  const name = `E2E Annuler ${suffix}`;
  const { id } = await post(page, '/api/admin/members', {
    name,
    phone: '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0'),
    joinedOn: `${YEAR - 2}-09-01`,
    category: 'ACTIVE_MEMBER',
  });
  await post(page, '/api/admin/cashbook/accounts', {
    name: `E2E Espèces ${suffix}`,
    type: 'CASH',
    openingBalance: 0,
  });

  const pay = async (): Promise<number> => {
    await page.goto(`/admin/dues/pay?member=${id}`);
    await expect(page.getByRole('button', { name: /\(septembre\)/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('radio', { name: `E2E Espèces ${suffix}` }).click();
    await page.locator('#payment-save, #payment-save-mobile').locator('visible=true').click();
    const label = await page.locator('#receipt-number').innerText();
    return Number(/CJD-\d{4}-(\d{4})/.exec(label)![1]);
  };
  const first = await pay();

  await page.goto(`/admin/members/${id}`);
  await page.getByRole('button', { name: /^Annuler le paiement/ }).click();
  await page.getByLabel("Motif de l'annulation").fill('Essai');
  await page.getByRole('button', { name: "Confirmer l'annulation" }).click();
  await expect(page.getByRole('button', { name: /^Annuler le paiement/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Reçu CJD-/ })).toBeVisible();
  await verifyAccessibility(page, 'Fiche après annulation');
  await expectNoHorizontalScroll(page, 'Fiche après annulation');

  // FR-012 : suivi, rapports et tableau de bord.
  const { counts } = await page.evaluate(
    async (year) => (await fetch(`/api/admin/dues?fiscalYear=${year}`)).json(),
    YEAR,
  );
  expect(counts.late).toBeGreaterThan(0);
  await page.goto('/admin/reports');
  // Ordinateur : « État des cotisations » est sous l'onglet « Catégories » (SPEC 015.4).
  if (test.info().project.name === 'desktop') {
    await page.getByRole('tab', { name: 'Catégories' }).click();
  }
  await expect(page.locator('#reports-dues [data-status="LATE"]')).toContainText(
    String(counts.late),
  );
  await expect(page.locator('#reports-dues [data-status="UP_TO_DATE"]')).toContainText(
    String(counts.upToDate),
  );
  // « À faire » n'annonce les retards qu'au trésorier (SPEC 011).
  const treasurer = await newSession(browser, 'TREASURER');
  await treasurer.goto('/admin/');
  if (test.info().project.name === 'desktop') {
    // SPEC 030 : sur ordinateur, la relance compte aussi les paiements partiels.
    await expect(treasurer.getByTestId('todo-DUES_TO_REMIND')).toContainText(
      /Relancer \d+ cotisations?/,
    );
  } else {
    await expect(treasurer.getByTestId('todo-LATE_DUES')).toContainText(
      new RegExp(`\\b${counts.late} cotisations? en retard`),
    );
  }
  await treasurer.context().close();

  // Mois de nouveau dus ; le numéro du reçu annulé n'est pas repris.
  expect(await pay()).toBeGreaterThan(first);
  await page.context().close();
});
