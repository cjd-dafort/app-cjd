import { expect, test } from '@playwright/test';
import { adresseUnique, creerCompte, dernierEmail, ipFictive, nettoyerComptes, verifierAccessibilite } from './support';

/**
 * US3 — Inviter et gérer les membres (spec 001) : l'administrateur invite un éditeur, qui se connecte par
 * l'invitation, ne voit pas « Paramètres » et se voit refuser l'accès direct à la page des utilisateurs.
 */
test.afterAll(() => nettoyerComptes());

/** « Utilisateurs 6 comptes » → 6. */
function nombreDeComptes(titre: string): number {
  return Number(/(\d+) comptes?/.exec(titre)![1]);
}

test('l\'administrateur invite un éditeur qui n\'accède pas aux paramètres', async ({ browser, request }) => {
  const admin = adresseUnique();
  const invite = adresseUnique();
  creerCompte(admin, 'ADMIN', 'Administrateur de test');

  // --- L'administrateur se connecte par lien magique.
  const contexteAdmin = await browser.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': ipFictive() }, ...(test.info().project.use as object) });
  const pageAdmin = await contexteAdmin.newPage();
  await pageAdmin.goto('/admin/connexion');
  await pageAdmin.getByLabel('Adresse e-mail').fill(admin);
  await pageAdmin.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await pageAdmin.goto((await dernierEmail(request, admin)).lien);
  await expect(pageAdmin).toHaveURL(/\/admin\/$/);

  // --- Il ouvre « Paramètres · Utilisateurs » et invite un éditeur.
  await pageAdmin.getByRole('link', { name: /Paramètres · Utilisateurs/ }).click();
  await expect(pageAdmin).toHaveURL(/\/admin\/parametres\/utilisateurs$/);
  await expect(pageAdmin).toHaveTitle(/Utilisateurs/);
  // La base de développement contient déjà d'autres comptes : on compte avant et après, sans chiffre absolu.
  const titre = pageAdmin.getByRole('heading', { name: /Utilisateurs/ });
  await expect(titre).toContainText(/\d+ comptes?/);
  const avant = nombreDeComptes(await titre.innerText());
  await verifierAccessibilite(pageAdmin, 'liste des utilisateurs');

  await pageAdmin.getByRole('button', { name: '+ Inviter un membre' }).click();
  await expect(pageAdmin.getByLabel('Nom')).toBeFocused();
  await pageAdmin.getByRole('button', { name: 'Envoyer l’invitation' }).click(); // formulaire vide
  await expect(pageAdmin.getByText('Saisissez le nom du membre.')).toBeVisible();
  await expect(pageAdmin.getByLabel('Nom')).toBeFocused();
  await verifierAccessibilite(pageAdmin, 'formulaire d\'invitation avec erreurs');

  await pageAdmin.getByLabel('Nom').fill('Éditeur de test');
  await pageAdmin.getByLabel('Adresse e-mail').fill(invite);
  await pageAdmin.getByRole('button', { name: 'Envoyer l’invitation' }).click();
  await expect(pageAdmin.getByRole('status').filter({ hasText: 'Invitation envoyée.' })).toBeVisible();
  await expect(pageAdmin.getByRole('button', { name: /Éditeur de test.*Invitation envoyée/s })).toBeVisible();
  await expect(pageAdmin.getByRole('button', { name: '+ Inviter un membre' })).toBeFocused();

  // --- L'invité reçoit l'e-mail et se connecte avec l'invitation (autre navigateur : autre appareil).
  const { sujet, lien } = await dernierEmail(request, invite);
  expect(sujet).toBe('Invitation au backoffice du C.J.D.');
  const contexteEditeur = await browser.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': ipFictive() }, ...(test.info().project.use as object) });
  const pageEditeur = await contexteEditeur.newPage();
  await pageEditeur.goto(lien);
  await expect(pageEditeur).toHaveURL(/\/admin\/$/);
  await expect(pageEditeur.getByRole('button', { name: 'Se déconnecter' })).toBeVisible();

  // --- Il ne voit pas « Paramètres ».
  await expect(pageEditeur.getByRole('link', { name: /Paramètres/ })).toHaveCount(0);

  // --- L'accès direct à la page est refusé avec le message de la spec.
  await pageEditeur.goto('/admin/parametres/utilisateurs');
  await expect(pageEditeur).toHaveURL(/\/admin\/$/);
  await expect(pageEditeur.getByRole('alert').filter({ hasText: 'Accès réservé aux administrateurs' })).toBeVisible();

  // --- Et l'API refuse aussi (SC-003) : la garde de l'interface n'est qu'ergonomique.
  const liste = await contexteEditeur.request.get('/api/admin/utilisateurs');
  expect(liste.status()).toBe(403);
  expect(await liste.text()).toContain('Accès réservé aux administrateurs');

  // --- L'administrateur voit maintenant l'invité devenu actif, et peut le désactiver (confirmation, focus sur « Annuler »).
  await pageAdmin.reload();
  await expect(titre).toContainText(`${avant + 1} comptes`);
  await pageAdmin.getByRole('button', { name: /Éditeur de test/ }).click();
  await pageAdmin.getByRole('button', { name: 'Désactiver le compte' }).click();
  const confirmation = pageAdmin.getByRole('alertdialog');
  await expect(confirmation).toContainText('Ses sessions ouvertes seront fermées immédiatement.');
  await expect(pageAdmin.getByRole('button', { name: 'Annuler' })).toBeFocused();
  await verifierAccessibilite(pageAdmin, 'confirmation de désactivation');
  await pageAdmin.getByRole('button', { name: 'Désactiver', exact: true }).click();
  await expect(pageAdmin.getByRole('status').filter({ hasText: 'sessions sont fermées' })).toBeVisible();

  // La session de l'éditeur est fermée immédiatement (US3.3).
  const moi = await contexteEditeur.request.get('/api/auth/moi');
  expect(moi.status()).toBe(401);

  await contexteAdmin.close();
  await contexteEditeur.close();
});
