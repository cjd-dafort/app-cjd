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
 * SPEC 013.3 — contrôle de caisse et clôture, en format mobile ET desktop. Aucun mois n'est clôturé ici : une clôture ne
 * se défait pas et bloquerait la base de développement (parcours couvert par MonthClosingTests et closing-page.spec).
 */
test.afterAll(() => {
  resetCash();
  cleanAccounts();
});

test('le trésorier compte les espèces : l’écart s’affiche, une caisse juste s’enregistre', async ({
  page,
  request,
}) => {
  await signIn(page, request, 'TREASURER');
  const name = `E2E Espèces ${randomUUID().slice(0, 6)}`;
  await page.goto('/admin/cash');
  await page.locator('#manage-accounts').click();
  const dialog = page.locator('#accounts-dialog');
  await dialog.getByRole('button', { name: 'Ajouter un compte' }).click();
  await dialog.getByLabel('Nom du compte').fill(name);
  await dialog.getByLabel('Type').selectOption('CASH');
  await dialog.getByLabel('Solde d’ouverture (MRU)').fill('1000');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog.getByRole('status')).toContainText(`Compte « ${name} » créé.`);
  await dialog.getByRole('button', { name: 'Fermer la fenêtre' }).click();

  // Lien d'en-tête, ou bandeau « à clôturer » quand un mois attend (BO-PC-Caisse).
  await page.locator('#closing-link, #closing-banner-link').click();
  await expect(page).toHaveURL(/\/admin\/cash\/closing$/);
  await expect(page.locator('#count-form')).toBeVisible();
  // Le choix du compte n'apparaît que s'il y en a plusieurs.
  if (await page.locator('#count-account').isVisible()) {
    await page.locator('#count-account').selectOption({ label: name });
  }
  await page.locator('#count-amount').fill('900');
  await expect(page.locator('#count-gap')).toContainText('−100');
  await expect(page.locator('#count-gap-note')).toBeVisible();
  await verifyAccessibility(page, `contrôle et clôture (${test.info().project.name})`);
  await expectNoHorizontalScroll(page, 'contrôle et clôture');

  await page.locator('#count-amount').fill('1000');
  await page.locator('#count-save').click();
  await expect(page.getByText('Contrôle enregistré, caisse juste')).toBeVisible();
  await expect(page.locator('#closing-open')).toHaveCount(0);
});
