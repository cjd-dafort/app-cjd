import { expect, test } from '@playwright/test';
import {
  addressUnique,
  createAccount,
  lastEmail,
  ipFake,
  cleanAccounts,
  verifyAccessibility,
  openAccountMenu,
  openSidebarMenu,
} from './support';

/**
 * US3 — Inviter et gérer les membres (spec 001) : l'administrateur invite un éditeur, qui se connecte par
 * l'invitation, ne voit pas « Paramètres » et se voit refuser l'accès direct à la page des utilisateurs.
 */
test.afterAll(() => cleanAccounts());

/** Onglet « Comptes (6) » ou « Tous 6 » → 6. */
function countDeAccounts(title: string): number {
  return Number(/\d+/.exec(title)![0]);
}

test("l'administrateur invite un éditeur qui n'accède pas aux paramètres", async ({
  browser,
  request,
}) => {
  const admin = addressUnique();
  const invited = addressUnique();
  createAccount(admin, 'ADMIN', 'Administrateur de test');

  // --- L'administrateur se connecte par lien magique.
  const contextAdmin = await browser.newContext({
    extraHTTPHeaders: { 'X-Forwarded-For': ipFake() },
    ...(test.info().project.use as object),
  });
  const pageAdmin = await contextAdmin.newPage();
  await pageAdmin.goto('/admin/login');
  await pageAdmin.getByLabel('Adresse e-mail').fill(admin);
  await pageAdmin.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await pageAdmin.goto((await lastEmail(request, admin)).link);
  await expect(pageAdmin).toHaveURL(/\/admin\/$/);

  // --- Il ouvre « Utilisateurs » (menu de la coque, spec 016) et invite un éditeur.
  // Au téléphone, l'entrée se trouve derrière l'onglet « Plus » ; sur ordinateur, dans le menu latéral.
  if (test.info().project.name === 'mobile') {
    await pageAdmin
      .getByRole('navigation', { name: 'Navigation du backoffice' })
      .getByRole('link', { name: 'Plus' })
      .tap();
  }
  await openSidebarMenu(pageAdmin, 'Réglages');
  await pageAdmin.getByRole('link', { name: 'Utilisateurs', exact: true }).click();
  await expect(pageAdmin).toHaveURL(/\/admin\/settings\/users$/);
  await expect(pageAdmin).toHaveTitle(/Utilisateurs/);
  await expect(pageAdmin.getByRole('heading', { level: 1 })).toHaveText('Utilisateurs et rôles');
  // La base de développement contient déjà d'autres comptes : on compte avant et après, sans chiffre absolu.
  // Ordinateur : onglet « Tous 6 » de la liste commune ; téléphone : onglet « Comptes (6) ».
  const desktop = test.info().project.name === 'desktop';
  const title = pageAdmin.getByRole('tab', { name: desktop ? /^Tous/ : /^Comptes/ });
  // « 0 » s'affiche le temps du chargement ; l'administrateur connecté compte au moins pour un.
  await expect(title).toContainText(/[1-9]\d*/);
  const before = countDeAccounts(await title.innerText());
  await verifyAccessibility(pageAdmin, 'liste des utilisateurs');

  await pageAdmin.getByRole('button', { name: 'Inviter un membre' }).click();
  await expect(pageAdmin.getByLabel('Nom')).toBeFocused();
  await pageAdmin
    .getByRole('button', { name: desktop ? 'Envoyer' : 'Envoyer l’invitation' })
    .click(); // formulaire vide
  await expect(pageAdmin.getByText('Saisissez le nom du membre.')).toBeVisible();
  await expect(pageAdmin.getByLabel('Nom')).toBeFocused();
  await verifyAccessibility(pageAdmin, "formulaire d'invitation avec erreurs");

  await pageAdmin.getByLabel('Nom').fill('Éditeur de test');
  await pageAdmin.getByLabel('E-mail').fill(invited);
  await pageAdmin
    .getByRole('button', { name: desktop ? 'Envoyer' : 'Envoyer l’invitation' })
    .click();
  await expect(
    pageAdmin
      .getByRole('status')
      .filter({ hasText: /Invitation envoyée(,| : le lien est) valable 7 jours/ }),
  ).toBeVisible();
  await expect(pageAdmin.getByRole('button', { name: 'Inviter un membre' })).toBeFocused();
  if (desktop) {
    await pageAdmin.getByRole('searchbox').fill('Éditeur de test'); // liste paginée
  }
  // Au téléphone, la ligne est un bouton ; sur ordinateur, une ligne de tableau (spec 017).
  await expect(
    test.info().project.name === 'desktop'
      ? pageAdmin.getByRole('row', { name: /Éditeur de test.*Invitation envoyée/s }).first()
      : pageAdmin.locator('button[data-user]', { hasText: /Éditeur de test.*Invitation envoyée/s }),
  ).toBeVisible();

  // --- L'invité reçoit l'e-mail et se connecte avec l'invitation (autre navigateur : autre appareil).
  const { subject, link } = await lastEmail(request, invited);
  expect(subject).toBe('Invitation au backoffice du C.J.D.');
  const contextEditor = await browser.newContext({
    extraHTTPHeaders: { 'X-Forwarded-For': ipFake() },
    ...(test.info().project.use as object),
  });
  const pageEditor = await contextEditor.newPage();
  await pageEditor.goto(link);
  await expect(pageEditor).toHaveURL(/\/admin\/$/);
  await openAccountMenu(pageEditor);
  await expect(pageEditor.getByRole('button', { name: 'Se déconnecter' })).toBeVisible();

  // --- Il ne voit pas « Paramètres ».
  await expect(pageEditor.getByRole('link', { name: /Paramètres/ })).toHaveCount(0);

  // --- L'accès direct à la page est refusé avec le message de la spec.
  await pageEditor.goto('/admin/settings/users');
  await expect(pageEditor).toHaveURL(/\/admin\/$/);
  await expect(
    pageEditor.getByRole('alert').filter({ hasText: 'Accès réservé aux administrateurs' }),
  ).toBeVisible();

  // --- Et l'API refuse aussi (SC-003) : la garde de l'interface n'est qu'ergonomique.
  const list = await contextEditor.request.get('/api/admin/users');
  expect(list.status()).toBe(403);
  expect(await list.text()).toContain('Accès réservé aux administrateurs');

  // --- L'administrateur voit maintenant l'invité devenu actif, et peut le désactiver (confirmation, focus sur « Annuler »).
  await pageAdmin.reload();
  await expect(title).toContainText(String(before + 1));
  if (desktop) {
    await pageAdmin.getByRole('searchbox').fill('Éditeur de test');
    await pageAdmin
      .getByRole('button', { name: /Éditeur de test/ })
      .first()
      .click();
    await pageAdmin.getByRole('button', { name: 'Désactiver', exact: true }).click();
  } else {
    await pageAdmin.getByRole('button', { name: 'Gérer Éditeur de test' }).first().click();
    await pageAdmin.getByRole('button', { name: 'Désactiver le compte' }).click();
  }
  const confirmation = pageAdmin.getByRole('alertdialog');
  await expect(confirmation).toContainText(
    desktop
      ? 'Ses sessions sont fermées tout de suite'
      : 'Ses sessions ouvertes seront fermées immédiatement.',
  );
  await expect(
    pageAdmin.getByRole('button', { name: desktop ? 'Retour' : 'Annuler', exact: true }),
  ).toBeFocused();
  await verifyAccessibility(pageAdmin, 'confirmation de désactivation');
  await pageAdmin
    .getByRole('button', { name: desktop ? 'Désactiver le compte' : 'Désactiver', exact: true })
    .click();
  await expect(
    pageAdmin
      .getByRole('status')
      .filter({ hasText: desktop ? 'Compte désactivé' : 'sessions sont fermées' }),
  ).toBeVisible();

  // La session de l'éditeur est fermée immédiatement (US3.3).
  const me = await contextEditor.request.get('/api/auth/me');
  expect(me.status()).toBe(401);

  await contextAdmin.close();
  await contextEditor.close();
});
