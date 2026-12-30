import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  readDueScale,
  resetCash,
  resetMembers,
  restoreDueScale,
  seedMembers,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 014 — Membres et cotisations, en format mobile ET desktop : l'administrateur fixe le barème mensuel ; le trésorier
 * ajoute un membre (avertissement de doublon), encaisse l'exercice (recette en caisse), le membre est « Payé jusqu'à août ».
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

/** Case à cocher au téléphone ; « Non » / « Oui » dans le panneau de l'ordinateur (BO-PC-Registre). */
async function setExempt(page: Page, exempt: boolean): Promise<void> {
  const field = page.locator('#member-exempt');
  await expect(field).toBeVisible();
  if ((await field.evaluate((e) => e.tagName)) === 'SELECT') {
    await field.selectOption({ label: exempt ? 'Oui' : 'Non' });
  } else {
    await field.setChecked(exempt);
  }
}

test('barème, membre, doublon, encaissement', async ({ browser }) => {
  const suffix = randomUUID().slice(0, 6);
  const name = `E2E Membre ${suffix}`;
  const number = phone();

  // 1. L'administrateur fixe le barème de l'exercice et crée un compte de trésorerie.
  // Sur ordinateur, « Enregistrer » ne s'active qu'après une saisie différente du barème en place (014.2).
  restoreDueScale(YEAR, '400;0;STUDENT=400');
  const admin = await newSession(browser, 'ADMIN');
  await createCashAccount(admin, `E2E Espèces ${suffix}`);
  await admin.goto('/admin/dues');
  // Le barème chargé remplit le formulaire : une saisie faite avant serait effacée. Attendre sa réponse, puis le bouton
  // (seul, il ne suffit pas : il est actif quelques millisecondes, le temps que l'écran se construise).
  const scale = admin.waitForResponse((r) => r.url().includes('/api/admin/dues/scales/') && r.ok());
  await admin.locator('#dues-scale, #dues-scale-mobile').locator('visible=true').click();
  await scale;
  const saveScale = admin.locator('#scale-save, #scale-save-mobile').locator('visible=true');
  await expect(admin.getByLabel('Étudiant·e', { exact: true })).toHaveValue('400');
  for (const category of ['Étudiant·e', 'Membre actif', 'Bureau', 'Sympathisant']) {
    await admin.getByLabel(category, { exact: true }).fill('500');
  }
  await saveScale.click();
  await expect(
    admin.getByRole('status').filter({ hasText: 'Barème enregistré pour les périodes' }),
  ).toBeVisible();
  await admin.context().close();

  // 2. Le trésorier ajoute un membre ; le même téléphone déclenche l'avertissement de doublon.
  const treasurer = await newSession(browser, 'TREASURER');
  await treasurer.goto('/admin/members/new');
  await verifyAccessibility(treasurer, 'Ajouter un membre');
  await treasurer.getByLabel('Nom', { exact: true }).fill(name);
  await treasurer.getByLabel('Téléphone').fill(number);
  // Inscrit dès le premier mois : les douze mois de l'exercice sont dus (SPEC 022).
  await treasurer.getByLabel('Date d’adhésion').fill(`${YEAR}-09-01`);
  await treasurer.locator('#member-category').selectOption({ label: 'Étudiant·e' });
  await treasurer.locator('#member-save').click();
  await expect(treasurer).toHaveURL(/\/admin\/members\/[0-9a-f-]+$/);
  await expect(treasurer.getByRole('heading', { name: new RegExp(name) })).toBeVisible();
  await verifyAccessibility(treasurer, 'Fiche membre');
  await expectNoHorizontalScroll(treasurer, 'Fiche membre');

  await treasurer.goto('/admin/members/new');
  await treasurer.getByLabel('Nom', { exact: true }).fill(`E2E Doublon ${suffix}`);
  await treasurer.getByLabel('Téléphone').fill(number);
  await treasurer.locator('#member-save').click();
  await expect(treasurer.locator('#member-open-existing')).toBeVisible();

  // 3. L'écran Cotisations : grille des mois (ordinateur) ou liste (téléphone).
  const search = treasurer.getByRole('searchbox', { name: /Rechercher/ }).locator('visible=true');
  await treasurer.goto('/admin/dues');
  await search.fill(suffix);
  await verifyAccessibility(treasurer, 'Cotisations');
  await expectNoHorizontalScroll(treasurer, 'Cotisations');
  await expect(treasurer.getByText(name).locator('visible=true').first()).toBeVisible();

  // 4. Encaissement des douze mois : la recette arrive en caisse, chaque mois est payé.
  await treasurer.locator('#dues-pay, #dues-pay-mobile').locator('visible=true').click();
  await treasurer.locator('#payment-search').fill(name);
  // La liste vient de s'afficher : un clic dans les premières millisecondes peut se perdre, on le répète alors.
  await expect(async () => {
    await treasurer.getByText(name).locator('visible=true').first().click();
    await expect(treasurer.locator('#month-0')).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
  for (let i = 0; i < 12; i++) {
    const button = treasurer.locator(`#month-${i}`);
    if ((await button.getAttribute('aria-pressed')) === 'false') await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
  }
  await treasurer.getByRole('radio', { name: `E2E Espèces ${suffix}` }).click();
  await treasurer.locator('#payment-save, #payment-save-mobile').locator('visible=true').click();
  await expect(treasurer.getByText('Cotisation encaissée', { exact: true })).toBeVisible();
  await treasurer
    .getByRole('link', { name: /^(Retour aux cotisations|Fermer)$/ })
    .last()
    .click();
  await search.fill(suffix);
  if (test.info().project.use.isMobile) {
    await expect(treasurer.getByText('Payé jusqu’à août')).toBeVisible();
  } else {
    const row = treasurer.getByRole('row', { name: new RegExp(name) });
    await expect(row.getByRole('img', { name: 'oct. : Payé' })).toBeVisible();
    await expect(row.getByRole('cell', { name: 'Étudiant·e' })).toBeVisible();
  }

  // 5. La fiche montre le paiement lié à la caisse ; l'annulation est réservée à l'administrateur.
  // Sur ordinateur, le panneau des cotisations ne porte pas la fiche : elle s'ouvre depuis le registre.
  if (!test.info().project.use.isMobile) {
    await treasurer.goto('/admin/members');
    await search.fill(suffix);
  }
  await treasurer
    .getByRole(test.info().project.use.isMobile ? 'link' : 'button', { name, exact: true })
    .locator('visible=true')
    .first()
    .click();
  await expect(treasurer.getByRole('link', { name: 'Voir en caisse' })).toBeVisible();
  await expect(treasurer.getByRole('button', { name: /^Annuler le paiement/ })).toBeDisabled();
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
  const search = treasurer.getByRole('searchbox', { name: /Rechercher/ }).locator('visible=true');
  await expect(search).toBeVisible();
  let reloads = 0;
  treasurer.on('request', (r) => {
    if (r.url().endsWith('/api/admin/members')) reloads++;
  });
  await search.fill(`FATIMETOU ${suffix.toUpperCase()}`);
  await expect(treasurer.getByText(`E2E Fatimétou ${suffix}`)).toBeVisible();
  expect(reloads).toBe(0);
  await verifyAccessibility(treasurer, 'Registre des membres');
  await expectNoHorizontalScroll(treasurer, 'Registre des membres');
  await treasurer.context().close();
});

test('exempter un membre, puis retirer l’exemption', async ({ browser }) => {
  const suffix = randomUUID().slice(0, 6);
  const name = `E2E Exemption ${suffix}`;
  const treasurer = await newSession(browser, 'TREASURER');
  await treasurer.goto('/admin/members/new');
  await treasurer.getByLabel('Nom', { exact: true }).fill(name);
  await treasurer.getByLabel('Téléphone').fill(phone());
  // Arrivé ce mois-ci : les mois antérieurs ne le concernent pas.
  await treasurer.getByLabel('Langue préférée').selectOption({ label: 'العربية' });
  await setExempt(treasurer, true);
  await treasurer.locator('#member-save').click();
  await expect(treasurer.locator('#member-exemptReason-error')).toBeVisible();
  await treasurer.getByLabel('Motif de l’exemption').fill('Décision du bureau');
  await verifyAccessibility(treasurer, 'Exempter un membre');
  await expectNoHorizontalScroll(treasurer, 'Exempter un membre');
  await treasurer.locator('#member-save').click();

  await expect(treasurer.locator('#member-exemption')).toBeVisible();
  await expect(treasurer.getByLabel('Langue préférée')).toHaveValue('AR');
  await expect(treasurer.locator('#member-pay')).toHaveCount(0);
  if (today.getMonth() !== 8) {
    await expect(treasurer.getByRole('img', { name: 'sept. : Non concerné' })).toBeVisible();
  }

  // Posée par erreur : elle s'efface. La fiche se modifie sur place (SPEC 014.1).
  await setExempt(treasurer, false);
  await treasurer.getByLabel(/Exemption posée par erreur/).check();
  await verifyAccessibility(treasurer, 'Retirer une exemption');
  await treasurer.locator('#member-save').click();
  await expect(treasurer.locator('#member-exemption')).toHaveCount(0);

  // De nouveau exempté, puis retrait ordinaire.
  await setExempt(treasurer, true);
  await treasurer.getByLabel('Motif de l’exemption').fill('Décision du bureau');
  await treasurer.locator('#member-save').click();
  await expect(treasurer.locator('#member-exemption')).toBeVisible();
  await setExempt(treasurer, false);
  await expect(treasurer.getByLabel(/Retirer à partir de ce mois/)).toBeChecked();
  await treasurer.locator('#member-save').click();
  await expect(treasurer.locator('#member-exemption')).toHaveCount(0);
  await treasurer.context().close();
});

test('suivi de 200 membres, avertissement et relance', async ({ browser }) => {
  test.setTimeout(120_000);
  const suffix = randomUUID().slice(0, 6);
  const name = `E2E Relance ${suffix}`;
  // Barème sans délai : le mois en cours est déjà dû. 200 membres actifs, un membre arabophone, un sans catégorie.
  restoreDueScale(YEAR, '500;0;STUDENT=500');
  seedMembers(200, name, YEAR);
  const treasurer = await newSession(browser, 'TREASURER');

  // SC-001 : retards et montant dû visibles sans défilement, moins d'une seconde après l'ouverture de l'écran.
  await treasurer.goto('/admin/');
  await treasurer.goto('/admin/dues');
  const late = treasurer
    .getByText(/En retard( ou partiel)?/)
    .locator('visible=true')
    .first();
  await expect(late).toBeInViewport();
  const read = await treasurer.evaluate(async (year) => {
    const start = performance.now();
    await (await fetch(`/api/admin/dues?fiscalYear=${year}`)).json();
    return performance.now() - start;
  }, YEAR);
  expect(read).toBeLessThan(1000);
  await treasurer.reload();
  const start = Date.now();
  await treasurer.locator('#dues-band, #dues-pay-mobile').locator('visible=true').waitFor();
  await treasurer.locator('#dues-missing-category').waitFor();
  expect(Date.now() - start).toBeLessThan(1000);
  await expect(treasurer.locator('#dues-missing-category a')).toHaveAttribute('href', /\/members$/);
  await expectNoHorizontalScroll(treasurer, 'Cotisations, 200 membres');

  // SPEC 014.3 : « Relancer » mène à l'écran de relance du membre (parcours complet : dues-reminder.spec.ts).
  await treasurer
    .getByRole('searchbox', { name: /Rechercher/ })
    .locator('visible=true')
    .fill(`${name} arabe`);
  if (test.info().project.use.isMobile) {
    await treasurer.getByRole('link', { name: `Relancer ${name} arabe sur WhatsApp` }).click();
    await expect(treasurer).toHaveURL(/\/dues\/remind\?members?=/);
    await expect(treasurer.locator('#reminder-text')).toHaveValue(/سبتمبر/);
  } else {
    // Sur ordinateur, la relance se fait dans le panneau (SPEC 014.4).
    await treasurer.getByRole('checkbox', { name: `Sélectionner ${name} arabe` }).check();
    await treasurer.getByRole('button', { name: 'Relancer', exact: true }).click();
    await expect(treasurer.locator('#remind-text')).toHaveValue(/سبتمبر/);
  }
  await treasurer.context().close();
});
