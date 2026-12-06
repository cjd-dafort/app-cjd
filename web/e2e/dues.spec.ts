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
 * SPEC 014 — Membres et cotisations, en format mobile ET desktop : l'administrateur fixe le barème ; le trésorier ajoute
 * un membre (avertissement de doublon), encaisse sa cotisation (recette en caisse), le membre passe « À jour ».
 * Pile de développement requise (voir playwright.config.ts). Le barème d'origine est restauré ; les membres « E2E … »
 * sont supprimés ou passés « Anciens ».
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

/** Compte de trésorerie « E2E … » créé par l'API (la caisse a ses propres parcours). */
async function createCashAccount(page: Page, name: string): Promise<void> {
  const status = await page.evaluate(async (accountName) => {
    const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
    const response = await fetch('/api/admin/cashbook/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
      body: JSON.stringify({ name: accountName, type: 'CASH', openingBalance: 0 }),
    });
    return response.status;
  }, name);
  expect(status).toBe(201);
}

/** Numéro mauritanien aléatoire (8 chiffres commençant par 4) pour ne pas heurter un membre existant. */
function phone(): string {
  return '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0');
}

test('barème, membre, doublon, encaissement', async ({ browser }) => {
  const suffix = randomUUID().slice(0, 6);
  const name = `E2E Membre ${suffix}`;
  const number = phone();

  // 1. L'administrateur fixe le barème de l'exercice et crée un compte de trésorerie.
  const admin = await newSession(browser, 'ADMIN');
  await createCashAccount(admin, `E2E Espèces ${suffix}`);
  await admin.goto('/admin/dues');
  await admin.locator('#dues-scale').click();
  await admin.getByLabel("Cotisation de l'exercice (MRU)").fill('500');
  await admin.locator('#scale-save').click();
  await expect(admin.getByRole('status').filter({ hasText: 'Barème enregistré.' })).toBeVisible();
  await admin.context().close();

  // 2. Le trésorier ajoute un membre ; le même téléphone déclenche l'avertissement de doublon.
  const treasurer = await newSession(browser, 'TREASURER');
  await treasurer.goto('/admin/members/new');
  await verifyAccessibility(treasurer, 'Ajouter un membre');
  await treasurer.getByLabel('Nom', { exact: true }).fill(name);
  await treasurer.getByLabel('Téléphone').fill(number);
  await treasurer.locator('#member-save').click();
  await expect(treasurer).toHaveURL(/\/admin\/members\/[0-9a-f-]+$/);
  await expect(treasurer.getByRole('heading', { level: 1 })).toHaveText(name);
  await verifyAccessibility(treasurer, 'Fiche membre');
  await expectNoHorizontalScroll(treasurer, 'Fiche membre');

  await treasurer.goto('/admin/members/new');
  await treasurer.getByLabel('Nom', { exact: true }).fill(`E2E Doublon ${suffix}`);
  await treasurer.getByLabel('Téléphone').fill(number);
  await treasurer.locator('#member-save').click();
  await expect(treasurer.locator('#member-open-existing')).toBeVisible();

  // 3. L'écran Cotisations.
  await treasurer.goto('/admin/dues');
  await treasurer.locator('#dues-search').fill(suffix);
  await verifyAccessibility(treasurer, 'Cotisations');
  await expectNoHorizontalScroll(treasurer, 'Cotisations');
  const pay = treasurer
    .getByRole('button', { name: `Encaisser la cotisation de ${name}` })
    .locator('visible=true')
    .first();
  await expect(pay).toBeVisible();

  // 4. Encaissement : la recette arrive en caisse, le membre passe « À jour ».
  await pay.click();
  const dialog = treasurer.locator('#payment-dialog');
  await expect(dialog.getByLabel('Montant (MRU)')).toHaveValue('500');
  await dialog.getByLabel('Compte de trésorerie').selectOption({ label: `E2E Espèces ${suffix}` });
  await dialog.locator('#payment-save').click();
  await expect(
    treasurer.getByRole('status').filter({ hasText: 'Paiement enregistré' }),
  ).toBeVisible();
  await treasurer.locator('#dues-search').fill(suffix);
  await expect(
    treasurer.getByText('À jour', { exact: true }).locator('visible=true').first(),
  ).toBeVisible();

  // 5. La fiche montre le paiement lié à la caisse ; l'annulation est réservée à l'administrateur.
  await treasurer.getByRole('link', { name }).locator('visible=true').first().click();
  await expect(treasurer.getByRole('link', { name: 'Voir en caisse' })).toBeVisible();
  await expect(treasurer.getByRole('button', { name: 'Annuler', exact: true })).toBeDisabled();
  await treasurer.context().close();
});

test('registre : recherche sans accents, sans rechargement', async ({ browser }) => {
  const suffix = randomUUID().slice(0, 6);
  const treasurer = await newSession(browser, 'TREASURER');
  await treasurer.goto('/admin/members/new');
  await treasurer.getByLabel('Nom', { exact: true }).fill(`E2E Fatimétou ${suffix}`);
  await treasurer.getByLabel('Téléphone').fill(phone());
  await treasurer.locator('#member-save').click();
  await expect(treasurer).toHaveURL(/\/admin\/members\/[0-9a-f-]+$/);

  await treasurer.goto('/admin/members');
  await expect(treasurer.locator('#members-search')).toBeVisible();
  let reloads = 0;
  treasurer.on('request', (r) => {
    if (r.url().endsWith('/api/admin/members')) reloads++;
  });
  await treasurer.locator('#members-search').fill(`FATIMETOU ${suffix.toUpperCase()}`);
  await expect(treasurer.getByText(`E2E Fatimétou ${suffix}`)).toBeVisible();
  expect(reloads).toBe(0);
  await verifyAccessibility(treasurer, 'Registre des membres');
  await expectNoHorizontalScroll(treasurer, 'Registre des membres');
  await treasurer.context().close();
});
