import { expect, test } from '@playwright/test';
import {
  addressUnique,
  createAccount,
  lastEmail,
  ipFake,
  cleanAccounts,
  verifyAccessibility,
  openAccountMenu,
  signIn,
} from './support';

/**
 * US1 — Se connecter par lien magique (spec 001) : parcours complet, de la demande à l'arrivée sur l'accueil.
 * SC-001 : un membre se connecte au téléphone en moins d'une minute, ouverture de l'e-mail comprise.
 */
test.afterAll(() => cleanAccounts());

test("un membre se connecte par lien magique en moins d'une minute", async ({ page, request }) => {
  const email = addressUnique();
  createAccount(email, 'EDITOR', 'Membre de test');
  await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': ipFake() });
  const start = Date.now();

  // Une page protégée renvoie vers la connexion.
  await page.goto('/admin/');
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page).toHaveTitle(/Connexion/);
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  await verifyAccessibility(page, 'écran de connexion');

  // Demande du lien : l'écran de confirmation prend le focus.
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  const confirmation = page.getByRole('status').filter({ hasText: 'Vérifiez votre boîte e-mail' });
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toBeFocused();
  await expect(confirmation).toContainText('Il est valable 15 minutes');
  await verifyAccessibility(page, 'écran « Vérifiez votre boîte e-mail »');

  // Lecture de l'e-mail et ouverture du lien.
  const { subject, link } = await lastEmail(request, email);
  expect(subject).toBe('Votre lien de connexion au backoffice du C.J.D.');
  await page.goto(link);

  // Arrivée sur l'accueil, connecté, sans le jeton dans l'adresse.
  await expect(page).toHaveURL(/\/admin\/$/);
  await openAccountMenu(page);
  await expect(page.getByRole('button', { name: 'Se déconnecter' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mon compte' })).toBeVisible();
  expect(Date.now() - start, "SC-001 : moins d'une minute").toBeLessThan(60_000);

  // Le lien est à usage unique : le rouvrir affiche l'écran « lien expiré ».
  await page.goto(link);
  await expect(page.getByRole('heading', { name: "Ce lien n'est plus valable" })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Recevoir un nouveau lien' })).toBeVisible();
  await verifyAccessibility(page, 'écran « lien expiré »');
});

test('une adresse inconnue reçoit le même écran, sans e-mail', async ({ page, request }) => {
  const unknown = addressUnique();
  await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': ipFake() });
  await page.goto('/admin/login');
  await page.getByLabel('Adresse e-mail').fill(unknown);
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Vérifiez votre boîte e-mail' }),
  ).toBeVisible();

  await page.waitForTimeout(1500);
  const search = await request.get(
    `${process.env['E2E_MAILPIT_URL'] ?? 'http://localhost:8025'}/api/v1/search`,
    {
      params: { query: `to:"${unknown}"` },
    },
  );
  expect(((await search.json()) as { messages: unknown[] }).messages).toHaveLength(0);
});

/**
 * Spec 017, US1 — mise en page de la connexion dans les deux formats (planches `BO-Mobile-Connexion` et
 * `BO-PC-Connexion`) : panneau d'accroche à partir de 1024 px, mêmes fonctions et mêmes libellés partout.
 */
test('la connexion suit la planche du format : panneau d’accroche en desktop, en-tête en mobile', async ({
  page,
}, testInfo) => {
  const desktop = testInfo.project.name === 'desktop';
  await page.goto('/admin/login');
  const tagline = page.getByText('Le site du club, entre les mains du bureau.');
  const mobileTitle = page.getByText('Backoffice du C.J.D', { exact: true });
  if (desktop) {
    await expect(tagline).toBeVisible();
    await expect(mobileTitle).toBeHidden();
    const panel = await page.getByTestId('auth-panel').boundingBox();
    expect(Math.round(panel!.width)).toBe(655); // 5 colonnes sur 11 de 1440 px (SPEC 031)
  } else {
    await expect(mobileTitle).toBeVisible();
    await expect(tagline).toBeHidden();
  }

  // Mêmes fonctions et mêmes libellés dans les deux formats (SC-005).
  await expect(page.getByRole('heading', { name: 'Connexion', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Adresse e-mail')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Recevoir un lien de connexion' })).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: /Utiliser un mot de passe|Se connecter avec un mot de passe/,
    }),
  ).toBeVisible();
  await verifyAccessibility(page, `connexion, lien (${testInfo.project.name})`);

  // L'ordre de tabulation suit l'ordre visuel : e-mail, envoi, bascule.
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Adresse e-mail')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Recevoir un lien de connexion' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', {
      name: /Utiliser un mot de passe|Se connecter avec un mot de passe/,
    }),
  ).toBeFocused();

  // Mode mot de passe : « Mot de passe oublié ? » sur la ligne de l'étiquette en desktop, sous le champ en mobile.
  await page
    .getByRole('button', { name: /Utiliser un mot de passe|Se connecter avec un mot de passe/ })
    .click();
  const label = await page.getByText('Mot de passe', { exact: true }).boundingBox();
  const forgotten = await page.getByRole('link', { name: 'Mot de passe oublié ?' }).boundingBox();
  const field = await page.getByLabel('Mot de passe', { exact: true }).boundingBox();
  if (desktop) {
    expect(Math.abs(forgotten!.y - label!.y)).toBeLessThan(12);
    expect(forgotten!.x).toBeGreaterThan(field!.x + field!.width / 2); // à l'extrémité de la ligne
  } else {
    expect(forgotten!.y).toBeGreaterThan(field!.y + field!.height - 1);
  }
  await verifyAccessibility(page, `connexion, mot de passe (${testInfo.project.name})`);
});

test('à 1920 px, le formulaire de connexion garde une largeur lisible', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'grand écran');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/admin/login');
  const form = await page.locator('main').boundingBox();
  expect(form!.width).toBeLessThanOrEqual(440);
  const panel = await page.getByTestId('auth-panel').boundingBox();
  expect(Math.round(panel!.width)).toBe(873);
});

test('la page d’ouverture du lien suit la planche du format (lien invalide)', async ({
  page,
}, testInfo) => {
  const desktop = testInfo.project.name === 'desktop';
  await page.goto('/admin/login/link/jeton-invalide-de-test');
  await expect(
    page.getByRole('heading', { name: "Ce lien n'est plus valable", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Recevoir un nouveau lien' })).toBeVisible();
  // Planche autonome (SPEC 001.1) : marque et carte de 440 px en desktop, pas de panneau d'accroche.
  await expect(page.getByText('C.J.D. · Backoffice')).toBeVisible();
  await expect(page.getByTestId('auth-panel')).toHaveCount(0);
  if (desktop) {
    expect(Math.round((await page.locator('main > div').boundingBox())!.width)).toBe(440);
  }
  await verifyAccessibility(page, `lien invalide (${testInfo.project.name})`);
});

test('« Nouveau mot de passe » : écran autonome de la planche, sans menu, panneau d’accroche en desktop', async ({
  page,
  request,
}, testInfo) => {
  const desktop = testInfo.project.name === 'desktop';
  await signIn(page, request, 'ADMIN');
  await page.goto('/admin/password'); // ancienne adresse : redirigée vers /new-password
  await expect(page).toHaveURL(/\/admin\/new-password$/);
  await expect(page.getByRole('heading', { name: 'Nouveau mot de passe', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Nouveau mot de passe', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enregistrer et continuer' })).toBeVisible();
  // Hors coque : ni menu latéral ni barre d'onglets, et un seul repère `main`.
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.locator('main')).toHaveCount(1);
  // La planche n'a pas de « Plus tard », dans aucun des deux formats.
  await expect(page.getByRole('link', { name: 'Plus tard' })).toHaveCount(0);
  if (desktop) {
    await expect(page.getByTestId('auth-panel')).toBeVisible();
  } else {
    await expect(page.getByText('C.J.D. · Backoffice')).toBeVisible();
  }
  await verifyAccessibility(page, `mot de passe (${testInfo.project.name})`);
});
