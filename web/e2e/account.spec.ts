import { expect, request as playwrightRequest, test } from '@playwright/test';
import { cleanAccounts, expectNoHorizontalScroll, openAccountMenu, signIn } from './support';

/**
 * SPEC 001.2 — « Mon compte » (scénarios 1 à 5), dans les deux formats (mobile 390 px, desktop 1440 px).
 * Le backoffice est en français (aucun dictionnaire arabe côté backoffice, comme les autres écrans livrés).
 */
test.afterAll(() => cleanAccounts());

async function openAccount(page: import('@playwright/test').Page): Promise<void> {
  await openAccountMenu(page);
  await page
    .getByRole('link', { name: /Mon compte/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/admin\/account$/);
  await expect(page.getByRole('heading', { name: 'Mon compte', level: 1 })).toBeVisible();
}

test('identité, nom, mot de passe, sessions et déconnexion', async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(120_000);
  await signIn(page, request, 'EDITOR');
  await openAccount(page);

  // Scénario 1 : identité en lecture seule, session courante marquée.
  await expect(page.getByRole('heading', { name: 'Éditeur de test', level: 2 })).toBeVisible();
  await expect(page.getByLabel('E-mail')).toHaveValue(/@exemple\.test/);
  await expect(page.getByText('Active', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Fermer la session|^Fermer/ })).toHaveCount(0);

  // Scénario 5 : renommer.
  await page.getByLabel('Nom affiché').fill('   ');
  await page.getByRole('button', { name: 'Enregistrer le nom' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Saisissez votre nom' })).toBeVisible();
  await page.getByLabel('Nom affiché').fill('Aïcha Test');
  await page.getByRole('button', { name: 'Enregistrer le nom' }).click();
  await expect(page.getByText('Nom enregistré.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Aïcha Test', level: 2 })).toBeVisible();

  // Scénario 2 : mot de passe trop court puis valide.
  await page.getByLabel('Nouveau mot de passe').fill('court');
  await page.getByRole('button', { name: 'Définir le mot de passe' }).click();
  await expect(page.getByText('au moins 10 caractères.').first()).toBeVisible();
  await page.getByLabel('Nouveau mot de passe').fill('un-mot-de-passe-solide');
  await page.getByLabel('Confirmer').fill('un-mot-de-passe-solide');
  await page.getByRole('button', { name: 'Définir le mot de passe' }).click();
  await expect(page.getByText(/Mot de passe enregistré/)).toBeVisible();

  // Scénario 3 : une deuxième session s'ouvre sur un autre appareil (API), puis « Fermer les autres ».
  const email = await page.getByLabel('E-mail').inputValue();
  const phone = await playwrightRequest.newContext({ baseURL: testInfo.project.use.baseURL });
  await phone.get('/api/auth/me');
  const token = (await phone.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN')!.value;
  const login = await phone.post('/api/auth/login', {
    data: { email, password: 'un-mot-de-passe-solide' },
    headers: { 'X-XSRF-TOKEN': token },
  });
  expect(login.status()).toBe(200);
  await page.reload();
  await expect(page.getByText('Appareil non identifié', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Fermer les autres/ }).click();
  await expect(page.getByText('Les autres sessions ont été fermées.')).toBeVisible();
  await expect(page.getByText('Appareil non identifié', { exact: true })).toHaveCount(0);
  expect((await phone.get('/api/auth/me')).status()).toBe(401);
  await phone.dispose();
  await expectNoHorizontalScroll(page, `Mon compte (${testInfo.project.name})`);

  // Scénario 4 : se déconnecter.
  await page.locator('bo-account').getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL(/\/admin\/login/);
  expect((await request.get('/api/auth/me')).status()).toBe(401);
});
