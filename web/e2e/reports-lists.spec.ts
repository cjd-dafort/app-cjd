import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cancelTransactions,
  cleanAccounts,
  expectNoHorizontalScroll,
  resetCash,
  resetGrants,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 015.3 — Rapports : catégories, subventions, soldes. Ordinateur : les trois listes, leur fiche, l'export et la
 * page qui ne défile pas ; téléphone : les trois sections. Pile de développement requise (voir playwright.config.ts).
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
const tag = randomUUID().slice(0, 8);
const funder = `E2E Listes ${tag}`;
const accountName = `E2E Listes ${tag}`;
const label = `E2E Recette ${tag}`;

test.afterAll(async ({ browser }) => {
  const admin = await newSession(browser, 'ADMIN');
  await admin.goto('/admin/');
  await cancelTransactions(admin, label);
  await admin.context().close();
  resetGrants();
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

/** Création par l'API de la session ouverte (jeton CSRF du navigateur). */
async function create(page: Page, path: string, body: unknown): Promise<{ id: string }> {
  const result = await page.evaluate(
    async ({ path, body }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: JSON.stringify(body),
      });
      return { status: response.status, json: await response.json() };
    },
    { path, body },
  );
  expect(result.status, path).toBe(201);
  return result.json;
}

test('les trois listes des rapports', async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await newSession(browser, 'TREASURER');
  await page.goto('/admin/reports');
  const account = await create(page, '/api/admin/cashbook/accounts', {
    name: accountName,
    type: 'BANK',
    openingBalance: 0,
  });
  await create(page, '/api/admin/cashbook/transactions', {
    type: 'INCOME',
    date: new Date().toISOString().slice(0, 10),
    amount: 1500,
    accountId: account.id,
    categoryId: '00000000-0000-7013-8000-000000000001',
    label,
  });
  await create(page, '/api/admin/grants', {
    funder,
    title: 'Cours du bac [essai]',
    grantedAmount: 100000,
    startDate: `${YEAR}-09-01`,
    endDate: `${YEAR + 1}-08-31`,
  });

  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await page.goto('/admin/reports');
    for (const name of [
      'Recettes par catégorie',
      'Dépenses par catégorie',
      'Subventions',
      'Soldes par compte',
    ]) {
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    }
    await expect(page.locator('[data-grant]').filter({ hasText: funder })).toContainText('Rapport');
    await expectNoHorizontalScroll(page, 'Rapports au téléphone');
    return;
  }

  /** La page ne défile pas : seules la liste et sa fiche le peuvent (SPEC 011.2, NFR-08). */
  const noPageScroll = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
    ).toBeLessThanOrEqual(1);
  const search = page.getByRole('searchbox', { name: 'Rechercher' });

  // Catégories : la somme des dépenses est égale au total de l'en-tête.
  await page.goto('/admin/reports?view=categories');
  const categories = page.getByRole('region', { name: 'Recettes et dépenses par catégorie' });
  await expect(categories.getByRole('row').nth(1)).toBeVisible();
  await categories.getByLabel('Lignes').selectOption('50');
  await categories.getByRole('tab', { name: /^Dépenses/ }).click();
  const digits = (text: string) => Number(text.replace(/\D/g, ''));
  await expect
    .poll(async () => {
      const amounts = await categories.locator('tbody tr td:nth-child(4)').allInnerTexts();
      return amounts.map(digits).reduce((a, b) => a + b, 0);
    })
    .toBe(digits(await page.locator('#reports-expense dd').innerText()));
  await expect(page.locator('#reports-export-annual')).toBeVisible();
  await verifyAccessibility(page, 'Rapports, catégories');
  await expectNoHorizontalScroll(page, 'Rapports, catégories');
  await noPageScroll();

  // Subventions : fiche, export de la ligne filtrée.
  await page.getByRole('tab', { name: 'Subventions', exact: true }).click();
  await expect(page).toHaveURL(/view=grants$/);
  await search.fill(funder);
  await page.getByRole('button', { name: funder }).click();
  await expect(page.locator('#reports-grant-open')).toBeVisible();
  const report = page.waitForEvent('download');
  await page.locator('#reports-grant-pdf').click();
  expect((await report).suggestedFilename()).toMatch(/^rapport-subvention-\d{4}-\d{2}-\d{2}\.pdf$/);
  await verifyAccessibility(page, 'Rapports, subventions');
  await noPageScroll();
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const workbook = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Excel (.xlsx)' }).click();
  expect((await workbook).suggestedFilename()).toMatch(/^subventions-\d{4}-\d{2}-\d{2}\.xlsx$/);
  await expect(page.locator('#reports-grant-new')).toBeVisible();

  // Soldes par compte.
  await page.goto('/admin/reports?view=accounts');
  await expect(page.getByText('Transferts entre comptes compris')).toBeVisible();
  await search.fill(accountName);
  await page.getByRole('button', { name: accountName }).click();
  await expect(page.locator('#list-detail-title')).toHaveText(accountName);
  await verifyAccessibility(page, 'Rapports, soldes');
  await expectNoHorizontalScroll(page, 'Rapports, soldes');
  await noPageScroll();
});
