import { expect, test } from '@playwright/test';
import { cleanAccounts, signIn, verifyAccessibility } from './support';

/**
 * SPEC 026 — Menu latéral repliable (ordinateur) : menus principaux en accordéon (US1), mode réduit aux icônes avec
 * panneau flottant, choix gardé d'une visite à l'autre (US2). Le menu latéral n'existe qu'à partir de 1024 px : le
 * projet « mobile » vérifie seulement qu'il reste absent (la barre d'onglets ne change pas).
 */
test.afterAll(() => cleanAccounts());

test('au téléphone, la barre d’onglets reste seule (pas de menu latéral)', async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'format téléphone');
  await signIn(page, request, 'ADMIN');
  await expect(page.getByRole('navigation', { name: 'Navigation du backoffice' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Menu du backoffice' })).toBeHidden();
});

test('accordéon : un seul menu ouvert, celui de la page affichée', async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', "menu latéral de l'ordinateur");
  await signIn(page, request, 'ADMIN');
  const menu = page.getByRole('navigation', { name: 'Menu du backoffice' });
  const finance = menu.getByRole('button', { name: /^Finances/ });
  const settings = menu.getByRole('button', { name: /^Réglages/ });

  // Tableau de bord : aucun menu ouvert.
  await expect(menu.locator('button[aria-expanded="true"]')).toHaveCount(0);

  await finance.click();
  await expect(finance).toHaveAttribute('aria-expanded', 'true');
  await menu.getByRole('link', { name: 'Caisse' }).click();
  await expect(page).toHaveURL(/\/admin\/cash$/);
  await expect(menu.getByRole('link', { name: 'Caisse' })).toHaveAttribute('aria-current', 'page');

  await settings.click();
  await expect(settings).toHaveAttribute('aria-expanded', 'true');
  await expect(finance).toHaveAttribute('aria-expanded', 'false');
  await expect(menu.getByRole('link', { name: 'Caisse' })).toHaveCount(0);

  // Arrivée directe sur une page : son menu est ouvert.
  await page.goto('/admin/settings/users');
  await expect(settings).toHaveAttribute('aria-expanded', 'true');
  await verifyAccessibility(page, 'menu latéral, accordéon');
});

test('mode réduit : icônes, panneau flottant, choix gardé', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', "menu latéral de l'ordinateur");
  await signIn(page, request, 'ADMIN');
  const menu = page.getByRole('navigation', { name: 'Menu du backoffice' });
  // D'autres pages (Rapports) ont aussi une zone complémentaire : celle du menu seulement.
  const aside = page.getByRole('complementary').filter({ has: menu });

  await page.getByRole('button', { name: 'Réduire le menu' }).click();
  await expect.poll(async () => (await aside.boundingBox())?.width).toBeCloseTo(72, 0);
  // La zone de contenu gagne la place libérée.
  const content = page.locator('#content');
  await expect.poll(async () => (await content.boundingBox())?.x).toBeLessThan(100);

  // Infobulle au survol, nom accessible inchangé.
  const finance = menu.getByRole('button', { name: /^Finances/ });
  await finance.hover();
  // L'infobulle est masquée aux lecteurs d'écran ; sans élément à traiter, le nom annoncé a le même texte (SPEC 027).
  await expect(
    finance.locator('[aria-hidden="true"]').filter({ hasText: /^Finances$/ }),
  ).toBeVisible();
  await expect(finance).toHaveAccessibleName(/^Finances(, \d+ à traiter)?$/);

  // Panneau flottant : ouvert au clic, fermé par Échap avec le focus rendu à l'icône.
  await finance.click();
  const panel = page.locator('#menu-finance');
  await expect(panel).toBeVisible();
  await verifyAccessibility(page, 'menu latéral réduit, panneau ouvert');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(finance).toBeFocused();

  // Clic dans le panneau : la page s'ouvre et le panneau se ferme.
  await finance.click();
  await panel.getByRole('link', { name: 'Rapports' }).click();
  await expect(page).toHaveURL(/\/admin\/reports/);
  await expect(panel).toBeHidden();

  // Le choix survit au rechargement.
  await page.reload();
  await expect.poll(async () => (await aside.boundingBox())?.width).toBeCloseTo(72, 0);
  await page.getByRole('button', { name: 'Déplier le menu' }).click();
  await expect.poll(async () => (await aside.boundingBox())?.width).toBeCloseTo(264, 0);
});

test('écran étroit : le menu se replie de lui-même (SPEC 030)', async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', "menu latéral de l'ordinateur");
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page, request, 'ADMIN');
  const menu = page.getByRole('navigation', { name: 'Menu du backoffice' });
  const aside = page.getByRole('complementary').filter({ has: menu });
  await expect.poll(async () => (await aside.boundingBox())?.width).toBeCloseTo(72, 0);
  await page.getByRole('button', { name: 'Déplier le menu' }).click();
  await expect.poll(async () => (await aside.boundingBox())?.width).toBeCloseTo(264, 0);
  await menu.getByRole('button', { name: /^Réglages/ }).click();
  await expect(menu.getByRole('link', { name: 'Mon compte' })).toBeVisible();
});
