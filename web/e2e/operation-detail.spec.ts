import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  resetCash,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 013.1 — Détail d'une opération et annulation, en format mobile ET desktop : ouvrir une dépense depuis la caisse,
 * lire ses informations, la modifier (historique avec l'ancienne valeur), puis l'annuler avec un motif : la
 * contre-opération apparaît et l'originale est barrée. Pile de développement requise (voir playwright.config.ts).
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

test('ouvrir une dépense, la modifier, puis l’annuler avec un motif (US1)', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const tag = randomUUID().slice(0, 6);
  const account = `E2E Espèces ${tag}`;
  const label = `E2E taxi ${tag}`;

  // Trésorier : compte et dépense justifiée.
  await signIn(page, request, 'TREASURER');
  await page.goto('/admin/cash');
  await page.locator('#manage-accounts').click();
  const accounts = page.locator('#accounts-dialog');
  await accounts.getByRole('button', { name: 'Ajouter un compte' }).click();
  await accounts.getByLabel('Nom du compte').fill(account);
  await accounts.getByLabel('Type').selectOption('CASH');
  await accounts.getByLabel('Solde d’ouverture (MRU)').fill('10000');
  await accounts.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(accounts.getByRole('status')).toContainText(`Compte « ${account} » créé.`);
  await accounts.getByRole('button', { name: 'Fermer la fenêtre' }).click();

  await page
    .getByRole('link', { name: 'Dépense', exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByLabel('Montant').fill('6000');
  await page.getByRole('radio', { name: new RegExp(account) }).click();
  await page.getByLabel('Catégorie').selectOption({ index: 1 });
  await page.getByLabel('Libellé').fill(label);
  await page.getByLabel('Payé à').fill('Chauffeur [essai]');
  await page
    .locator('#receipt-file')
    .setInputFiles({ name: 'recu.png', mimeType: 'image/png', buffer: PHOTO });
  await expect(page.locator('#receipt-name')).toHaveText('recu.png');
  await page.getByRole('button', { name: 'Enregistrer la dépense' }).click();
  await expect(page).toHaveURL(/\/admin\/cash\/[0-9a-f-]{36}$/);
  const url = new URL(page.url()).pathname;
  await expect(page.locator('#operation-number')).toHaveText(/^OP-\d{4}-\d{4,}$/);

  // « Modifier » : formulaire pré-rempli, puis l'historique garde l'ancienne valeur.
  await page.locator('#transaction-edit').click();
  await expect(page.getByLabel('Montant')).toHaveValue(/^6\s?000$/);
  await expect(page.getByLabel('Libellé')).toHaveValue(label);
  await page.getByLabel('Montant').fill('6100');
  await page.getByRole('button', { name: /^Enregistrer/ }).click();
  await expect(page).toHaveURL(new RegExp(`${url}$`));
  await expect(page.getByText(/montant 6\s000 → 6\s100/)).toBeVisible();

  // Administrateur : valide, puis annule depuis le détail ouvert au journal.
  const use = test.info().project.use;
  const context = await browser.newContext({
    baseURL: use.baseURL,
    viewport: use.viewport,
    isMobile: use.isMobile,
    hasTouch: use.hasTouch,
    locale: 'fr-FR',
  });
  const admin = await context.newPage();
  await signIn(admin, context.request, 'ADMIN');
  await admin.goto(url);
  await admin
    .getByRole('button', { name: isDesktop() ? 'Valider la dépense' : 'Valider', exact: true })
    .click();
  await expect(admin.getByText(/Validée par/)).toBeVisible();
  await admin.goto('/admin/cash');
  if (isDesktop()) {
    // La fiche s'ouvre à droite de la liste, avec un lien vers la page entière (SPEC 011.2, FR-011).
    await admin.getByRole('searchbox', { name: 'Rechercher' }).fill(label);
    await admin.getByRole('button', { name: label, exact: true }).click();
    await expect(admin.locator('#list-detail-title')).toHaveText(label);
    await verifyAccessibility(admin, 'fiche d’une opération');
    await admin.getByRole('link', { name: 'Modifier ou annuler' }).click();
  } else {
    await admin.getByRole('link', { name: label }).first().click();
  }
  await expect(admin.getByRole('heading', { name: /^Opération/ })).toBeVisible();
  await verifyAccessibility(admin, `détail d’une opération (${test.info().project.name})`);
  await expectNoHorizontalScroll(admin, 'détail d’une opération');

  await admin.getByRole('button', { name: 'Annuler l’opération' }).click();
  // Fenêtre au téléphone ; sur ordinateur, à la place du justificatif (BO-PC-Operation-Detail).
  const dialog = isDesktop()
    ? admin.locator('#cancel-panel')
    : admin.getByRole('dialog', { name: 'Annuler cette opération ?' });
  await expect(dialog).toContainText(/\+6\s100 MRU sur/);
  await expect(dialog.getByRole('textbox')).toBeFocused();
  await verifyAccessibility(admin, `annulation (${test.info().project.name})`);
  // Grisé sans motif (aria-disabled) : le clic forcé montre l'explication.
  await dialog.locator('#decision-confirm').click({ force: true });
  await expect(dialog.getByText('Indiquez le motif de l’annulation')).toBeVisible();
  await dialog.getByRole('textbox').fill('Montant saisi en double.');
  await dialog.locator('#decision-confirm').click();
  await expect(dialog).toBeHidden();
  await expect(admin.locator('#cancel-note')).toContainText(`« Annulation — ${label} »`);
  await expect(admin.locator('article ui-amount')).toHaveCSS(
    'text-decoration-line',
    'line-through',
  );
  await expect(admin.locator('#decision-status')).toHaveText('Annulée');
  await expectNoHorizontalScroll(admin, 'opération annulée');

  await admin.locator('#reversal-link').click();
  await expect(admin.locator('#original-link')).toBeVisible();
  await context.close();
});
