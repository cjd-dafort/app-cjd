import { expect, test } from '@playwright/test';
import {
  addressUnique,
  cleanAccounts,
  createAccount,
  ipFake,
  lastEmail,
  openSidebarMenu,
  verifyAccessibility,
} from './support';

/**
 * SPEC 016 — Coque du backoffice : connexion par lien, navigation au téléphone (barre d'onglets → « Plus » →
 * « Paramètres du site »), navigation sur ordinateur (menu latéral), rôles et déconnexion. Les deux projets Playwright
 * (390 px et 1440 px) servent de largeurs de référence ; chaque parcours ne s'exécute qu'à la largeur qui le concerne.
 * Limites volontaires : « téléphone » (barre d'onglets, « Plus »), « ordinateur » (menu latéral) et les bascules ne
 * s'exécutent que dans le projet concerné (`test.skip` par format) ; la pastille, « Aller au contenu » et le contrôle
 * des rôles tournent dans les deux.
 */
test.afterAll(() => cleanAccounts());

async function connect(
  page: import('@playwright/test').Page,
  request: import('@playwright/test').APIRequestContext,
  role: 'ADMIN' | 'EDITOR',
): Promise<void> {
  const email = addressUnique();
  createAccount(email, role, role === 'ADMIN' ? 'Administrateur de test' : 'Éditeur de test');
  await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': ipFake() });
  await page.goto('/admin/login');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await page.goto((await lastEmail(request, email)).link);
  await expect(page).toHaveURL(/\/admin\/$/);
}

test('au téléphone : Accueil → Plus → Paramètres du site, puis déconnexion', async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'parcours du téléphone');
  await connect(page, request, 'ADMIN');

  const tabBar = page.getByRole('navigation', { name: 'Navigation du backoffice' });
  await expect(tabBar).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Menu du backoffice' })).toBeHidden();
  await expect(tabBar.getByRole('link', { name: 'Accueil' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await verifyAccessibility(page, 'coque au téléphone, accueil');

  // Deux touchers : Plus, puis Paramètres du site.
  await tabBar.getByRole('link', { name: 'Plus' }).tap();
  await expect(page).toHaveURL(/\/admin\/more$/);
  await expect(page.getByRole('heading', { name: 'Plus' })).toBeVisible();
  await expect(tabBar.getByRole('link', { name: 'Plus' })).toHaveAttribute('aria-current', 'page');
  await verifyAccessibility(page, 'écran « Plus »');

  await page.getByRole('link', { name: /Paramètres du site/ }).tap();
  await expect(page).toHaveURL(/\/admin\/settings$/);
  await expect(page.getByRole('heading', { name: 'Paramètres du site' })).toBeVisible();
  // La barre d'onglets reste visible et ne masque pas le bouton « Enregistrer ».
  await expect(tabBar).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeInViewport();

  // Déconnexion depuis « Plus ».
  await tabBar.getByRole('link', { name: 'Plus' }).tap();
  await page.getByRole('button', { name: 'Se déconnecter' }).tap();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(tabBar).toBeHidden();
});

test('sur ordinateur : menu latéral, entrée courante, déconnexion', async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', "parcours de l'ordinateur");
  await connect(page, request, 'ADMIN');

  const menu = page.getByRole('navigation', { name: 'Menu du backoffice' });
  await expect(menu).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Navigation du backoffice' })).toBeHidden();
  await expect(menu.getByRole('link', { name: 'Tableau de bord' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await verifyAccessibility(page, 'coque sur ordinateur, accueil');

  await openSidebarMenu(page, 'Réglages');
  await menu.getByRole('link', { name: /Paramètres du site/ }).click();
  await expect(page).toHaveURL(/\/admin\/settings$/);
  await expect(menu.getByRole('link', { name: /Paramètres du site/ })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(menu.getByRole('link', { name: 'Tableau de bord' })).not.toHaveAttribute(
    'aria-current',
    'page',
  );

  // L'écran « Plus » n'a pas lieu d'être sur grand écran : retour au tableau de bord.
  await page.goto('/admin/more');
  await expect(page).toHaveURL(/\/admin\/$/);

  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(menu).toBeHidden();
});

test("un éditeur ne voit pas les entrées réservées à l'administrateur", async ({
  page,
  request,
}) => {
  await connect(page, request, 'EDITOR');
  const visible = page.getByRole('navigation', {
    name: /Navigation du backoffice|Menu du backoffice/,
  });
  await expect(visible).toBeVisible();
  // Sur téléphone, les entrées des groupes sont dans « Plus ».
  if (await page.getByRole('navigation', { name: 'Navigation du backoffice' }).isVisible()) {
    await page.getByRole('link', { name: 'Plus' }).click();
  }
  await expect(page.getByRole('link', { name: /Paramètres du site/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Page d’accueil/ })).toHaveCount(0);

  // L'accès direct reste refusé (la garde fait foi, pas le masquage).
  await page.goto('/admin/settings');
  await expect(page.getByRole('heading', { name: 'Paramètres du site' })).toHaveCount(0);
});

test('la bascule 1023 → 1024 px conserve la page courante et la saisie', async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'redimensionnement');
  await connect(page, request, 'ADMIN');
  await page.goto('/admin/settings');
  await page.setViewportSize({ width: 1023, height: 800 });
  await expect(page.getByRole('navigation', { name: 'Navigation du backoffice' })).toBeVisible();
  await page.getByLabel('Numéro Bankily').fill('2233');
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(page.getByRole('navigation', { name: 'Menu du backoffice' })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/settings$/);
  await expect(page.getByLabel('Numéro Bankily')).toHaveValue('2233');
});

test('« Aller au contenu » déplace le focus sur la zone principale', async ({ page, request }) => {
  await connect(page, request, 'ADMIN');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Aller au contenu' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  // La coque intercepte le clic (pas de changement d'URL) et déplace le focus sur la zone principale.
  await expect(page.locator('#content')).toBeFocused();
});

test('la pastille « N à compléter » accompagne « Paramètres du site »', async ({
  page,
  request,
}, testInfo) => {
  await connect(page, request, 'ADMIN');
  // Sur téléphone l'entrée se trouve dans « Plus » ; sur ordinateur, dans le menu latéral.
  if (testInfo.project.name === 'mobile') {
    await page.getByRole('link', { name: 'Plus' }).tap();
  }
  await openSidebarMenu(page, 'Réglages');
  const entry = page.getByRole('link', { name: /Paramètres du site/ });
  await expect(entry).toBeVisible();
  await expect(entry).toContainText(/\d+ à compléter/);
});

test('à 1440 px, le menu de 264 px est visible et la barre d’onglets absente', async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'format desktop de référence (1440 px)');
  await connect(page, request, 'ADMIN');
  expect(page.viewportSize()?.width).toBe(1440);
  const menu = page.getByRole('complementary');
  await expect(menu).toBeVisible();
  expect((await menu.boundingBox())?.width).toBeCloseTo(264, 0);
  await expect(page.getByRole('navigation', { name: 'Navigation du backoffice' })).toBeHidden();
  await verifyAccessibility(page, 'coque à 1440 px');
});

test('la bascule 1440 → 1023 px conserve la page courante', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'redimensionnement');
  await connect(page, request, 'ADMIN');
  await page.goto('/admin/settings');
  await page.getByLabel('Numéro Bankily').fill('4455');
  await page.setViewportSize({ width: 1023, height: 800 });
  await expect(page.getByRole('navigation', { name: 'Navigation du backoffice' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Menu du backoffice' })).toBeHidden();
  await expect(page.getByLabel('Numéro Bankily')).toHaveValue('4455');
  await expect(page).toHaveURL(/\/admin\/settings$/);
  await expect(page.getByRole('heading', { name: 'Paramètres du site' })).toBeVisible();
});
