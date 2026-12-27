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
  await expectNoHorizontalScroll(page, 'utilisateurs');

  if (desktop) {
    // Liste commune (SPEC 031) : onglets avec leur nombre, recherche, fiche à droite.
    await expect(page.getByRole('tab', { name: /^Tous \d+$/ })).toBeVisible();
    await page.getByRole('searchbox').fill(editorName);
    await page.getByRole('tab', { name: /^Trésoriers/ }).click();
    await expect(page.getByText('Aucun résultat pour ces filtres')).toBeVisible();
    await page.getByRole('tab', { name: /^Éditeurs 1$/ }).click();
    await page.getByRole('button', { name: editorName }).click();
    const sheet = page.getByRole('complementary').filter({ hasText: editorEmail });
    await expect(sheet.getByRole('radiogroup')).toBeVisible();
    await verifyAccessibility(page, 'fiche d’un compte');
    await sheet.getByRole('button', { name: 'Fermer ses sessions' }).click();
    await expect(page.getByText('Toutes ses sessions sont fermées')).toBeVisible();
  } else {
    await expect(page.getByRole('tab', { name: /^Comptes \(\d+\)$/ })).toBeVisible();
    await expect(
      page.getByText(/administrateurs? actifs? · il doit toujours en rester au moins un\./),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Éditeurs', exact: true }).click();
    await expect(page.getByRole('button', { name: `Gérer ${editorName}` })).toBeVisible();
    await page.getByRole('button', { name: 'Trésoriers', exact: true }).click();
    await expect(page.getByRole('button', { name: `Gérer ${editorName}` })).toHaveCount(0);
    await page.getByRole('button', { name: 'Tous', exact: true }).click();
    await page.getByRole('button', { name: `Gérer ${editorName}` }).click();
    const panel = page.getByRole('dialog', { name: 'Gérer le compte' });
    await expect(panel.getByRole('radiogroup')).toBeVisible();
    await verifyAccessibility(page, 'gérer le compte');
    await panel.getByRole('button', { name: 'Fermer toutes ses sessions' }).click();
    await expect(panel.getByRole('status')).toContainText(
      `Toutes les sessions de ${editorName} sont fermées.`,
    );
    await panel.getByRole('button', { name: 'Fermer' }).first().click();
  }
  expect((await other.request.get('/api/auth/me')).status()).toBe(401);
  await other.close();

  // Onglet « Rôles et permissions ».
  await page.getByRole('tab', { name: 'Rôles et permissions' }).click();
  if (desktop) {
    const matrix = page.getByRole('table', { name: 'Permissions par rôle' });
    await expect(matrix.getByRole('columnheader', { name: 'Administrateur' })).toBeVisible();
    await expect(matrix.getByRole('checkbox')).toHaveCount(0);
    await expect(page.getByRole('tab', { name: /^Toutes 12$/ })).toBeVisible();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exporter' }).click();
    await page.getByRole('button', { name: 'Excel (.xlsx)' }).click();
    expect((await download).suggestedFilename()).toMatch(/\.xlsx$/);
  } else {
    const panelRoles = page.getByRole('tabpanel');
    await expect(panelRoles.locator('li[data-permission]')).toHaveCount(12);
    await expect(panelRoles.getByRole('img', { name: 'Admin : autorisé' }).first()).toBeVisible();
    await expect(panelRoles.getByRole('button')).toHaveCount(0);
  }
  await expectNoHorizontalScroll(page, 'matrice des permissions');
  await verifyAccessibility(page, 'rôles et permissions');
});

test('ordinateur étroit : la liste des comptes tient à l’écran et la fiche s’ouvre', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'desktop', 'liste commune : ordinateur seulement');
  await signIn(page, page.context().request, 'ADMIN');
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/admin/settings/users');
    const row = page.getByRole('table', { name: 'Comptes' }).locator('[id^="row-"]').first();
    await expect(row).toBeVisible();
    await expectNoHorizontalScroll(page, `/settings/users @ ${width}px`);
    await row.click();
    await expect(page.locator('#list-detail-title')).toBeFocused();
    await expect(page.locator('#list-detail-title')).toBeInViewport();
  }
});
