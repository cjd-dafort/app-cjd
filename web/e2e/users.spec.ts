import { expect, test } from '@playwright/test';
import {
  addressUnique,
  cleanAccounts,
  createAccount,
  expectNoHorizontalScroll,
  ipFake,
  lastEmail,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 001.3 — Utilisateurs et rôles, en format mobile ET desktop : filtres, « Fermer toutes ses sessions » sur un
 * compte (sa session est fermée), onglet « Rôles et permissions » (12 lignes, lecture seule). Pile de développement
 * requise ; les comptes `e2e-…` sont retirés. Le seul administrateur actif n'est pas testable ici (base partagée,
 * plusieurs administrateurs) : il l'est par les tests de l'API et du composant.
 */
test.afterAll(() => cleanAccounts());

test('l’administrateur filtre, ferme les sessions d’un compte et consulte la matrice', async ({
  page,
  browser,
  request,
}) => {
  const desktop = test.info().project.name === 'desktop';
  await signIn(page, page.context().request, 'ADMIN');

  // Un éditeur connecté sur un autre appareil.
  const editorEmail = addressUnique();
  const editorName = `Éditeur ${editorEmail.slice(4, 12)}`;
  createAccount(editorEmail, 'EDITOR', editorName);
  const other = await browser.newContext({
    extraHTTPHeaders: { 'X-Forwarded-For': ipFake() },
    ...(test.info().project.use as object),
  });
  const editorPage = await other.newPage();
  await editorPage.goto('/admin/login');
  await editorPage.getByLabel('Adresse e-mail').fill(editorEmail);
  await editorPage.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await editorPage.goto((await lastEmail(request, editorEmail)).link);
  await expect(editorPage).toHaveURL(/\/admin\/$/);
  expect((await other.request.get('/api/auth/me')).status()).toBe(200);

  await page.goto('/admin/settings/users');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Utilisateurs et rôles');
  await expect(page.getByRole('tab', { name: /^Comptes \(\d+\)$/ })).toBeVisible();
  await expect(
    page.getByText(/administrateurs? actifs? · il doit toujours en rester au moins un\./),
  ).toBeVisible();
  await expectNoHorizontalScroll(page, 'utilisateurs');

  // Filtres.
  await page.getByRole('button', { name: 'Éditeurs', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Éditeurs', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: `Gérer ${editorName}` })).toBeVisible();
  await page.getByRole('button', { name: 'Trésoriers', exact: true }).click();
  await expect(page.getByRole('button', { name: `Gérer ${editorName}` })).toHaveCount(0);
  await page.getByRole('button', { name: 'Tous', exact: true }).click();

  // « Gérer » : panneau latéral (desktop) ou fenêtre (mobile).
  await page.getByRole('button', { name: `Gérer ${editorName}` }).click();
  const panel = desktop
    ? page.locator('#panel-manage')
    : page.getByRole('dialog', { name: 'Gérer le compte' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('radiogroup')).toBeVisible();
  await verifyAccessibility(page, 'gérer le compte');
  await panel.getByRole('button', { name: 'Fermer toutes ses sessions' }).click();
  await expect(panel.getByRole('status')).toContainText(
    `Toutes les sessions de ${editorName} sont fermées.`,
  );
  expect((await other.request.get('/api/auth/me')).status()).toBe(401);
  await other.close();

  // Onglet « Rôles et permissions ».
  if (!desktop) {
    await panel.getByRole('button', { name: 'Fermer' }).first().click();
  }
  await page.getByRole('tab', { name: 'Rôles et permissions' }).click();
  const panelRoles = page.getByRole('tabpanel');
  if (desktop) {
    await expect(page.locator('[data-role-card]')).toHaveCount(3);
    const matrix = page.getByRole('table', { name: 'Permissions par rôle' });
    await expect(matrix.getByRole('row')).toHaveCount(13); // en-tête + 12 fonctions
    await expect(matrix.getByRole('columnheader', { name: 'Administrateur' })).toBeVisible();
  } else {
    await expect(panelRoles.locator('li[data-permission]')).toHaveCount(12);
    await expect(panelRoles.getByRole('img', { name: 'Admin : autorisé' }).first()).toBeVisible();
  }
  await expect(page.getByRole('tabpanel').getByRole('button')).toHaveCount(0);
  await expectNoHorizontalScroll(page, 'matrice des permissions');
  await verifyAccessibility(page, 'rôles et permissions');
});

test('ordinateur étroit : le tableau des comptes tient dans sa carte, « Gérer » reste visible et le panneau s’ouvre', async ({
  page,
}) => {
  test.skip(
    test.info().project.name !== 'desktop',
    'mise en page à colonnes : ordinateur seulement',
  );
  await signIn(page, page.context().request, 'ADMIN');
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/admin/settings/users');
    const card = page.locator('#panel-accounts');
    const manage = card.locator('table [id^="manage-"]').first();
    await expect(manage).toBeVisible();
    const box = await card.boundingBox();
    const table = await card.locator('table').boundingBox();
    const button = await manage.boundingBox();
    // Le tableau n'est pas coupé par la carte (overflow caché) : sa dernière colonne et « Gérer » y tiennent.
    expect(table!.x + table!.width, `tableau à ${width}px`).toBeLessThanOrEqual(
      box!.x + box!.width + 1,
    );
    expect(button!.x + button!.width, `« Gérer » à ${width}px`).toBeLessThanOrEqual(
      box!.x + box!.width,
    );
    await expectNoHorizontalScroll(page, `/settings/users @ ${width}px`);
    await manage.click();
    await expect(page.locator('#manage-title')).toBeFocused();
    await expect(page.locator('#manage-title')).toBeInViewport();
  }
});
