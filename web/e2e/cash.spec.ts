import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  resetCash,
  openSidebarMenu,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 013 — Caisse, en format mobile ET desktop : le trésorier crée un compte, saisit une dépense avec la photo du
 * justificatif ; un administrateur la valide et le solde baisse ; transfert entre deux comptes ; export CSV. Pile de
 * développement requise (voir playwright.config.ts). Les écritures ne sont jamais supprimées : les comptes « E2E … »
 * sont désactivés en fin de parcours.
 */
test.afterAll(() => {
  resetCash();
  cleanAccounts();
});

const isDesktop = () => test.info().project.name === 'desktop';

/** Photo de justificatif : PNG 2 × 2 valide (l'API la réencode en JPEG sans métadonnées). */
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==',
  'base64',
);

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

async function createCashAccount(page: Page, name: string, type: string, opening: string) {
  await page.locator('#manage-accounts').click();
  const dialog = page.locator('#accounts-dialog');
  await dialog.getByRole('button', { name: 'Ajouter un compte' }).click();
  await dialog.getByLabel('Nom du compte').fill(name);
  await dialog.getByLabel('Type').selectOption(type);
  await dialog.getByLabel('Solde d’ouverture (MRU)').fill(opening);
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog.getByRole('status')).toContainText(`Compte « ${name} » créé.`);
  await dialog.getByRole('button', { name: 'Fermer la fenêtre' }).click();
}

function accountCard(page: Page, name: string) {
  return page.locator('button[aria-pressed]').filter({ hasText: name });
}

async function openNew(page: Page, type: 'Recette' | 'Dépense' | 'Transfert') {
  // Barre d'actions de l'en-tête (ordinateur) ou saisie rapide (téléphone) : même libellé, même adresse.
  await page
    .getByRole('link', { name: type, exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/admin\/cash\/new\?type=/);
}

test('le trésorier saisit une dépense justifiée, un administrateur la valide, le solde baisse', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const id = randomUUID().slice(0, 6);
  const cash = `E2E Espèces ${id}`;
  const bank = `E2E Banque ${id}`;

  // 1. Trésorier : la caisse est dans sa navigation, pas les contenus du site.
  await signIn(page, request, 'TREASURER');
  await openSidebarMenu(page, 'Finances');
  await page.getByRole('link', { name: 'Caisse' }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/admin\/cash$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Caisse' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Actualités' })).toHaveCount(0);

  await createCashAccount(page, cash, 'CASH', '5000');
  await createCashAccount(page, bank, 'BANK', '0');
  await expect(accountCard(page, cash)).toContainText(/5\s000/);

  // 2. Dépense avec photo : en attente, solde inchangé. SC-001 : moins de 2 minutes au téléphone.
  const started = Date.now();
  await openNew(page, 'Dépense');
  await page.getByLabel('Montant').fill('1500');
  await page.getByRole('radio', { name: new RegExp(cash) }).click();
  await page.getByLabel('Catégorie').selectOption({ index: 1 });
  await page.getByLabel('Libellé').fill(`E2E cahiers ${id}`);
  await page.getByLabel('Payé à').fill('Librairie [essai]');
  await page.locator('#receipt-file').setInputFiles({
    name: 'recu.png',
    mimeType: 'image/png',
    buffer: PHOTO,
  });
  await expect(page.locator('#receipt-name')).toHaveText('recu.png');
  await page.getByRole('button', { name: 'Enregistrer la dépense' }).click();
  await expect(page).toHaveURL(/\/admin\/cash\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: 'Dépense à valider' })).toBeVisible();
  expect(
    Date.now() - started,
    'SC-001 : saisie d’une dépense justifiée en moins de 2 min',
  ).toBeLessThan(120_000);
  const expenseUrl = new URL(page.url()).pathname;
  // Le trésorier ne décide pas.
  await expect(page.getByRole('button', { name: 'Valider', exact: true })).toHaveCount(0);
  await page.goto('/admin/cash');
  await expect(accountCard(page, cash)).toContainText(/5\s000/);
  // Téléphone : bandeau ; ordinateur : panneau « À valider » (FR-018), sans décision pour le trésorier.
  const expenseId = expenseUrl.split('/').pop()!;
  if (isDesktop()) {
    await expect(page.locator('#pending-banner')).toHaveCount(0);
    await expect(page.locator(`#pending-open-${expenseId}`)).toBeVisible();
    await expect(page.locator(`#pending-validate-${expenseId}`)).toHaveCount(0);
  } else {
    await expect(page.locator('#pending-banner')).toBeVisible();
  }
  await verifyAccessibility(page, `caisse (${test.info().project.name})`);
  await expectNoHorizontalScroll(page, 'caisse');

  // 3. Administrateur : voit le justificatif sans quitter l'écran et valide.
  const admin = await newSession(browser, 'ADMIN');
  if (isDesktop()) {
    // Depuis le panneau « À valider » : le détail s'ouvre en page entière (FR-017, FR-018).
    await admin.goto('/admin/cash');
    await admin.locator(`#pending-validate-${expenseId}`).click();
    await expect(admin).toHaveURL(new RegExp(`${expenseUrl}\\?decision=validate$`));
    await expect(admin.locator('#transaction-validate')).toBeFocused();
    await expect(admin.locator('#journal-heading')).toHaveCount(0);
    await expect(admin.getByRole('button', { name: 'Ouvrir en grand' })).toBeVisible();
  } else {
    await admin.goto(expenseUrl);
  }
  await expect(admin.getByRole('img', { name: 'Justificatif de l’opération' })).toBeVisible();
  await verifyAccessibility(admin, `dépense à valider (${test.info().project.name})`);
  await expectNoHorizontalScroll(admin, 'dépense à valider');
  await admin
    .getByRole('button', { name: isDesktop() ? 'Valider la dépense' : 'Valider', exact: true })
    .click();
  await expect(admin.getByText(/Validée par Administrateur de test/)).toBeVisible();
  await admin.goto('/admin/cash');
  await expect(accountCard(admin, cash)).toContainText(/3\s500/);
  // FR-019 : la dépense validée entre dans le solde du mois du compte.
  await accountCard(admin, cash).click();
  await expect(admin.locator('#journal-footer')).toContainText(/Solde du mois\s*−1\s500/);
  await accountCard(admin, cash).click();

  // 4. Transfert entre les deux comptes : deux soldes modifiés.
  await openNew(admin, 'Transfert');
  await admin.getByLabel('Montant').fill('1000');
  await admin
    .getByRole('radiogroup', { name: 'Depuis' })
    .getByRole('radio', { name: new RegExp(cash) })
    .click();
  await admin
    .getByRole('radiogroup', { name: 'Vers' })
    .getByRole('radio', { name: new RegExp(bank) })
    .click();
  await admin.getByRole('button', { name: 'Enregistrer le transfert' }).click();
  await expect(admin.getByRole('heading', { name: 'Transfert', exact: true })).toBeVisible();
  await admin.goto('/admin/cash');
  await expect(accountCard(admin, cash)).toContainText(/2\s500/);
  await expect(accountCard(admin, bank)).toContainText(/1\s000/);

  // 5. Journal filtré sur le compte, puis export CSV des lignes filtrées.
  await accountCard(admin, cash).click();
  await expect(accountCard(admin, cash)).toHaveAttribute('aria-pressed', 'true');
  await admin.locator('#filter-period').selectOption('ALL');
  await expect(admin.getByText(`E2E cahiers ${id}`).first()).toBeVisible();
  const href = await admin.locator('#export-csv').getAttribute('href');
  const csv = await admin.request.get(href!);
  expect(csv.status()).toBe(200);
  expect(csv.headers()['content-type']).toContain('text/csv');
  expect(await csv.text()).toContain(`E2E cahiers ${id}`);

  if (isDesktop()) {
    await expect(admin.locator('table')).toBeVisible();
  } else {
    await expect(admin.locator('table')).toHaveCount(0);
  }
  await admin.context().close();
});

test('sur ordinateur, la saisie s’ouvre en page entière ; « Annuler » ramène au journal (FR-017)', async ({
  page,
  request,
}) => {
  test.skip(!isDesktop(), 'pages entières : format ordinateur');
  await signIn(page, request, 'TREASURER');
  await page.goto('/admin/cash');
  await openNew(page, 'Dépense');
  await expect(page.locator('#journal-heading')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Fil d’Ariane' })).toContainText('Caisse');
  await expect(page.getByText('Glissez une image ou un PDF ici')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Effet sur le compte' })).toBeVisible();
  await verifyAccessibility(page, 'saisie (desktop)');
  await expectNoHorizontalScroll(page, 'saisie (desktop)');
  await page.locator('#transaction-cancel').click();
  await expect(page).toHaveURL(/\/admin\/cash$/);
  await expect(page.locator('#journal-heading')).toBeFocused();
});

test('un éditeur n’entre pas dans la caisse ; un trésorier n’entre pas dans les contenus', async ({
  page,
  browser,
  request,
}) => {
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/cash');
  await expect(page).toHaveURL(/\/admin\/$/);
  await expect(page.getByRole('alert')).toContainText(
    'Accès réservé au trésorier et aux administrateurs',
  );

  const treasurer = await newSession(browser, 'TREASURER');
  await treasurer.goto('/admin/news');
  await expect(treasurer).toHaveURL(/\/admin\/$/);
  await expect(treasurer.getByRole('alert')).toContainText(
    'Accès réservé aux éditeurs et aux administrateurs',
  );
  await treasurer.context().close();
});
