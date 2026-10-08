import { expect, test } from '@playwright/test';
import { adresseUnique, creerCompte, dernierEmail, ipFictive, nettoyerComptes, verifierAccessibilite } from './support';

/**
 * US1 — Se connecter par lien magique (spec 001) : parcours complet, de la demande à l'arrivée sur l'accueil.
 * SC-001 : un membre se connecte au téléphone en moins d'une minute, ouverture de l'e-mail comprise.
 */
test.afterAll(() => nettoyerComptes());

test('un membre se connecte par lien magique en moins d\'une minute', async ({ page, request }) => {
  const email = adresseUnique();
  creerCompte(email, 'EDITEUR', 'Membre de test');
  await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': ipFictive() });
  const debut = Date.now();

  // Une page protégée renvoie vers la connexion.
  await page.goto('/admin/');
  await expect(page).toHaveURL(/\/admin\/connexion$/);
  await expect(page).toHaveTitle(/Connexion/);
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  await verifierAccessibilite(page, 'écran de connexion');

  // Demande du lien : l'écran de confirmation prend le focus.
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  const confirmation = page.getByRole('status').filter({ hasText: 'Vérifiez votre boîte e-mail' });
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toBeFocused();
  await expect(confirmation).toContainText('Il est valable 15 minutes.');
  await verifierAccessibilite(page, 'écran « Vérifiez votre boîte e-mail »');

  // Lecture de l'e-mail et ouverture du lien.
  const { sujet, lien } = await dernierEmail(request, email);
  expect(sujet).toBe('Votre lien de connexion au backoffice du C.J.D.');
  await page.goto(lien);

  // Arrivée sur l'accueil, connecté, sans le jeton dans l'adresse.
  await expect(page).toHaveURL(/\/admin\/$/);
  await expect(page.getByRole('button', { name: 'Se déconnecter' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mon mot de passe' })).toBeVisible();
  expect(Date.now() - debut, 'SC-001 : moins d\'une minute').toBeLessThan(60_000);

  // Le lien est à usage unique : le rouvrir affiche l'écran « lien expiré ».
  await page.goto(lien);
  await expect(page.getByRole('heading', { name: 'Lien expiré ou déjà utilisé' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Demander un nouveau lien' })).toBeVisible();
  await verifierAccessibilite(page, 'écran « lien expiré »');
});

test('une adresse inconnue reçoit le même écran, sans e-mail', async ({ page, request }) => {
  const inconnue = adresseUnique();
  await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': ipFictive() });
  await page.goto('/admin/connexion');
  await page.getByLabel('Adresse e-mail').fill(inconnue);
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Vérifiez votre boîte e-mail' })).toBeVisible();

  await page.waitForTimeout(1500);
  const recherche = await request.get(`${process.env['E2E_MAILPIT_URL'] ?? 'http://localhost:8025'}/api/v1/search`, {
    params: { query: `to:"${inconnue}"` },
  });
  expect(((await recherche.json()) as { messages: unknown[] }).messages).toHaveLength(0);
});
