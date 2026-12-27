import { expect, test } from '@playwright/test';
import {
  WIDTHS,
  addressUnique,
  cleanAccounts,
  createAccount,
  expectNoHorizontalScroll,
  ipFake,
  lastEmail,
  verifyAccessibility,
} from './support';

/**
 * SPEC 001.1 : « Mot de passe oublié », de la connexion au tableau de bord, puis rejeu du lien. Joué en mobile (390 px)
 * ET desktop (1440 px) par les projets Playwright. Le backoffice n'a pas de version arabe (aucun dictionnaire dans
 * `admin`) : le parcours est en français seulement `[À CONFIRMER]`.
 */
test.afterAll(() => cleanAccounts());

test('un membre retrouve son accès sans aide, et le lien ne sert qu’une fois', async ({
  page,
  request,
}, testInfo) => {
  const email = addressUnique();
  createAccount(email, 'EDITOR', 'Membre de test');
  await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': ipFake() });
  const start = Date.now();

  // Depuis la connexion en mode mot de passe, « Mot de passe oublié ? » ouvre l'écran dédié.
  await page.goto('/admin/login');
  await page
    .getByRole('button', { name: /Utiliser un mot de passe|Se connecter avec un mot de passe/ })
    .click();
  await page.getByRole('link', { name: 'Mot de passe oublié ?' }).click();
  await expect(page).toHaveURL(/\/admin\/forgot-password$/);
  await expect(page.getByRole('heading', { name: 'Mot de passe oublié', level: 1 })).toBeVisible();
  await expectNoHorizontalScroll(page, 'mot de passe oublié');
  await verifyAccessibility(page, `mot de passe oublié (${testInfo.project.name})`);

  // Étape 1 : adresse requise, puis étape 2 annoncée et focalisée.
  await page.getByRole('button', { name: 'Recevoir le lien' }).click();
  await expect(page.getByText('Saisissez une adresse e-mail valide.')).toBeVisible();
  await page.getByLabel('E-mail').fill(email);
  await page.getByRole('button', { name: 'Recevoir le lien' }).click();
  const confirmation = page.getByRole('status').filter({ hasText: 'Vérifiez votre boîte e-mail' });
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toBeFocused();
  await expect(confirmation).toContainText('lien valable 15 minutes');
  await expectNoHorizontalScroll(page, 'lien envoyé');
  await verifyAccessibility(page, `lien envoyé (${testInfo.project.name})`);

  // Étape 3 : le lien de l'e-mail ouvre la session et mène au nouveau mot de passe.
  const { subject, link } = await lastEmail(request, email);
  expect(subject).toBe('Réinitialisation de votre mot de passe C.J.D.');
  await page.goto(link);
  await expect(page).toHaveURL(/\/admin\/new-password$/);
  await expect(page.getByRole('heading', { name: 'Nouveau mot de passe', level: 1 })).toBeVisible();
  await expectNoHorizontalScroll(page, 'nouveau mot de passe');

  // Deux champs différents : message sous le second champ, rien n'est enregistré.
  const first = page.getByLabel('Nouveau mot de passe', { exact: true });
  const second = page.getByLabel('Confirmer');
  await first.fill('Un-bon-mot-de-passe-12');
  await expect(
    page.locator(
      testInfo.project.name === 'desktop' ? '#password-length' : 'ui-password-strength p',
    ),
  ).toContainText('solide');
  await second.fill('Un-autre-mot-de-passe');
  const save = page.getByRole('button', { name: 'Enregistrer et continuer' });
  if (testInfo.project.name === 'desktop') {
    // Planche PC (SPEC 031) : écart signalé en direct, bouton grisé.
    await expect(page.getByText('Les deux saisies ne sont pas identiques.')).toBeVisible();
    await expect(save).toHaveAttribute('aria-disabled', 'true');
  } else {
    await save.click();
    await expect(page.getByText('Les deux mots de passe ne sont pas identiques.')).toBeVisible();
    await expect(second).toBeFocused();
  }
  await verifyAccessibility(page, `nouveau mot de passe, erreur (${testInfo.project.name})`);

  await second.fill('Un-bon-mot-de-passe-12');
  await page.getByRole('button', { name: 'Enregistrer et continuer' }).click();
  await expect(page).toHaveURL(/\/admin\/$/);
  expect(Date.now() - start, 'SC-001 : moins de 3 minutes').toBeLessThan(180_000);

  // Rejeu du lien : « Ce lien n'est plus valable » et accès à une nouvelle demande.
  await page.goto(link);
  await expect(
    page.getByRole('heading', { name: "Ce lien n'est plus valable", level: 1 }),
  ).toBeVisible();
  await expectNoHorizontalScroll(page, 'lien plus valable');
  await verifyAccessibility(page, `lien plus valable (${testInfo.project.name})`);
  await page.getByRole('link', { name: 'Recevoir un nouveau lien' }).click();
  await expect(page).toHaveURL(/\/admin\/forgot-password$/);
});

test('une adresse inconnue voit le même écran et ne reçoit rien', async ({ page, request }) => {
  const unknown = addressUnique();
  await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': ipFake() });
  await page.goto('/admin/forgot-password');
  await page.getByLabel('E-mail').fill(unknown);
  await page.getByRole('button', { name: 'Recevoir le lien' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Vérifiez votre boîte e-mail' }),
  ).toBeVisible();

  await page.waitForTimeout(1500);
  const search = await request.get(
    `${process.env['E2E_MAILPIT_URL'] ?? 'http://localhost:8025'}/api/v1/search`,
    { params: { query: `to:"${unknown}"` } },
  );
  expect(((await search.json()) as { messages: unknown[] }).messages).toHaveLength(0);
});

test('aucun défilement horizontal de 360 à 1920 px', async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/admin/forgot-password');
    await expectNoHorizontalScroll(page, `mot de passe oublié @ ${width}`);
  }
});
