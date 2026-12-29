import { Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  signIn,
  slowDown,
  verifyAccessibility,
} from './support';

/**
 * SPEC 006.2 — historique, restauration et suppression d'une action, en format mobile ET desktop. Pile de
 * développement requise (voir playwright.config.ts). Les actions créées sont supprimées avec les comptes de test.
 */
test.afterAll(() => cleanAccounts());

const isDesktop = () => test.info().project.name === 'desktop';

/** « Historique » : en bas de l'éditeur au téléphone, dans la fiche sur ordinateur (SPEC 006.3). */
async function openHistory(page: Page): Promise<void> {
  if (isDesktop()) {
    await page.locator('#link-close').click();
    await expect(page).toHaveURL(/\/admin\/actions\/[0-9a-f-]{36}$/);
  }
  await page.locator('#link-history').click();
}

test('un administrateur consulte l’historique, restaure une ancienne version puis supprime l’action', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const unique = randomUUID().slice(0, 6);
  const first = `Journée d’orientation ${unique}`;
  const second = `Forum des métiers ${unique}`;
  await signIn(page, request, 'ADMIN');

  // Création puis modification : deux versions.
  await page.goto('/admin/actions/new');
  await page.locator('#action-date').fill('2026-07-04');
  await page.locator('#action-title-fr').fill(first);
  await page.locator('#button-save').click();
  await expect(page).toHaveURL(/\/admin\/actions\/[0-9a-f-]{36}\/edit$/);
  await page.locator('#action-title-fr').fill(second);
  // Attendre la réponse : sinon la saisie suivante serait écrasée par la version enregistrée qui revient.
  await Promise.all([
    page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().includes('/api/admin/actions/'),
    ),
    page.locator('#button-save').click(),
  ]);
  await expect(page.locator('#badge-status')).toHaveText('Brouillon');

  // Garde commune « Quitter sans enregistrer ? » (SPEC 011.3) : lien « Historique » au téléphone, « Fermer » sur ordinateur (SPEC 006.3).
  const leave = page.locator(isDesktop() ? '#link-close' : '#link-history');
  await page.locator('#action-title-fr').fill(`${second} (non enregistré)`);
  await leave.click();
  await expect(page.locator('#leave')).toBeVisible();
  // SPEC 027, US2 : la touche Entrée par réflexe garde la saisie.
  await expect(page.locator('#leave-stay')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#leave')).toBeHidden();
  await expect(page.locator('#action-title-fr')).toHaveValue(`${second} (non enregistré)`);
  await page.locator('#action-title-fr').fill(second);
  await openHistory(page);

  await expect(page).toHaveURL(/\/admin\/actions\/[0-9a-f-]{36}\/history$/);
  await expect(page.locator('#history-heading')).toBeVisible();
  const rows = page.locator('#history-list > li');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Version de travail');
  await expect(rows.first()).toContainText('Texte français du titre modifié');
  await expect(rows.last()).toContainText('Création de l’action');
  if (!isDesktop()) {
    await expect(rows.first().getByRole('button', { name: /Restaurer/ })).toHaveCount(0);
  }
  await verifyAccessibility(page, 'historique d’une action');
  await expectNoHorizontalScroll(page, 'historique d’une action');
  if (isDesktop()) {
    // BO-PC-Action-Historique : la liste des actions s'efface, le fil d'Ariane et « Retour à l’édition » restent.
    await expect(page.locator('#actions-heading')).toHaveCount(0);
    await expect(page.locator('#link-back-to-editing')).toBeVisible();
  }

  // Restauration : la version de travail reprend le premier titre, rien n'est publié.
  if (isDesktop()) {
    // La version choisie s'affiche à droite ; la confirmation précède la restauration, sans quitter l'écran.
    await rows.first().getByRole('button').click();
    await expect(page.locator('#button-restore')).toHaveCount(0);
    await rows.last().getByRole('button').click();
    await page.locator('#button-restore').click();
    await page.locator('#button-restore-confirm').click();
    await expect(page.getByText('Version restaurée dans la version de travail')).toBeVisible();
    await expect(rows).toHaveCount(3);
    await page.locator('#link-back-to-editing').click();
  } else {
    await rows
      .last()
      .getByRole('button', { name: /Restaurer/ })
      .click();
  }
  await expect(page).toHaveURL(/\/admin\/actions\/[0-9a-f-]{36}\/edit$/);
  await expect(page.locator('#action-title-fr')).toHaveValue(first);
  if (!isDesktop()) {
    await expect(page.getByText('Version restaurée dans la version de travail')).toBeVisible();
  }
  await expect(page.locator('#badge-status')).toHaveText('Brouillon');

  if (isDesktop()) {
    await page.locator('#link-close').click(); // la suppression est dans la fiche (BO-PC-Actions)
  }
  // US2 : confirmation de suppression, feuille en bas au téléphone, boîte centrée sur ordinateur.
  await page.locator('#button-delete').click();
  const dialog = page.locator('#confirmation-delete');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#confirmation-delete-text')).toContainText('jamais été publiée');
  const box = (await dialog.boundingBox())!;
  const viewport = page.viewportSize()!;
  if (isDesktop()) {
    expect(Math.round(box.width)).toBe(520);
    expect(box.y + box.height).toBeLessThan(viewport.height - 40);
    await expect(page.locator('#button-delete-confirm')).toHaveText('Supprimer l’action', {
      useInnerText: true,
    });
    await expect(dialog.getByLabel('Fermer')).toBeVisible();
  } else {
    expect(Math.round(box.x)).toBe(0);
    expect(Math.round(box.width)).toBe(viewport.width);
    expect(Math.round(box.y + box.height)).toBe(viewport.height);
    await expect(page.locator('#button-delete-confirm')).toHaveText('Supprimer', {
      useInnerText: true,
    });
  }
  await verifyAccessibility(page, 'confirmation de suppression');
  // SPEC 027, US2 : Tab va d'« Annuler » à « Supprimer », de gauche à droite comme à l'écran ; Entrée ne supprime rien.
  const cancel = page.locator('#button-delete-cancel');
  const confirm = page.locator('#button-delete-confirm');
  expect((await cancel.boundingBox())!.x).toBeLessThan((await confirm.boundingBox())!.x);
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(confirm).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.locator('#button-delete')).toBeVisible();

  await page.locator('#button-delete').click();
  await page.locator('#button-delete-confirm').click();
  await expect(page).toHaveURL(/\/admin\/actions$/);
  await expect(page.getByText(first)).toHaveCount(0);
});

test('un éditeur voit l’historique mais pas « Supprimer l’action »', async ({ page, request }) => {
  const unique = randomUUID().slice(0, 6);
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/actions/new');
  await page.locator('#action-date').fill('2026-07-04');
  await page.locator('#action-title-fr').fill(`Brouillon ${unique}`);
  await page.locator('#button-save').click();
  await expect(page).toHaveURL(/\/admin\/actions\/[0-9a-f-]{36}\/edit$/);
  await expect(page.locator('#action-title-fr')).toHaveValue(`Brouillon ${unique}`);

  await openHistory(page);
  await expect(page.locator('#history-list > li')).toHaveCount(1);
  await page.goBack();
  await expect(page.locator('#link-history')).toBeVisible();
  await expect(page.locator('#button-delete')).toHaveCount(0);
});

test('connexion lente : « Historique » s’ouvre au premier clic (SPEC 029, US3)', async ({
  page,
  request,
}) => {
  await signIn(page, request, 'EDITOR');
  await slowDown(page, /\/api\/admin\/actions\/[0-9a-f-]{36}$/, 1_500);
  await page.goto('/admin/actions/new');
  await page.locator('#action-date').fill('2026-07-04');
  await page.locator('#action-title-fr').fill(`Connexion lente ${randomUUID().slice(0, 6)}`);
  await page.locator('#button-save').click();
  await expect(page).toHaveURL(/\/admin\/actions\/[0-9a-f-]{36}\/edit$/);
  const sheet = page.url().replace(/\/edit$/, '');
  const link = page.locator('#link-history');

  if (!isDesktop()) {
    // Au téléphone, le lien est en bas de l'éditeur : il n'est proposé qu'une fois l'action chargée.
    await page.reload();
    await expect(link).toHaveCount(0);
    await link.click();
    await expect(page.locator('#history-list > li')).toHaveCount(1);
    return;
  }

  // Sur ordinateur, la fiche le propose dès son ouverture (US3.1, US3.2).
  await page.locator('#link-close').click();
  await link.click();
  await expect(page).toHaveURL(`${sheet}/history`);
  await expect(page.locator('#history-list > li')).toHaveCount(1);
  await page.goto(sheet);
  const loaded = page.waitForResponse((r) => r.url().endsWith(sheet.split('/').pop()!));
  await link.click();
  await expect(page).toHaveURL(`${sheet}/history`);
  // La fin du chargement de l'action ne ramène pas à la fiche (US3.4).
  await loaded;
  await expect(page.locator('#history-list > li')).toHaveCount(1);
  await expect(page).toHaveURL(`${sheet}/history`);
});
