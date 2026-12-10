import { expect, test } from '@playwright/test';
import { cleanAccounts, expectNoHorizontalScroll, signIn, verifyAccessibility } from './support';

/**
 * SPEC 018 — Backoffice installable : manifeste, état « Hors connexion » sur la connexion et dans la coque, en
 * mobile et en desktop (projets `mobile` et `desktop`). Le service worker n'est actif que sur le build de production :
 * la mise en cache elle-même est couverte par `pwa-config.spec.ts` et la validation T016.
 */
test.afterAll(() => cleanAccounts());

const OFFLINE = 'Hors connexion — les données métier ne sont pas disponibles hors ligne.';

test('le backoffice déclare un manifeste installable limité à /admin/', async ({
  page,
  request,
}) => {
  await page.goto('/admin/login');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0A2A5E');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(new URL(href!, page.url()).toString())).json();
  expect(manifest.start_url).toBe('/admin/');
  expect(manifest.scope).toBe('/admin/');
  expect(manifest.display).toBe('standalone');
  for (const icon of manifest.icons) {
    const response = await request.get(new URL(icon.src, new URL(href!, page.url())).toString());
    expect(response.ok(), icon.src).toBe(true);
  }
});

test('hors ligne, l’écran de connexion annonce « Hors connexion », puis l’état disparaît au retour du réseau', async ({
  page,
  context,
}) => {
  await page.goto('/admin/login');
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();

  await context.setOffline(true);
  const status = page.getByRole('status').filter({ hasText: OFFLINE });
  await expect(status).toBeVisible();
  // La bannière est dans le flux : le titre de l'écran reste visible, rien n'est masqué.
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeInViewport();
  await expectNoHorizontalScroll(page, 'connexion hors ligne');
  await verifyAccessibility(page, 'connexion hors ligne');

  await context.setOffline(false);
  await expect(page.getByText(OFFLINE)).toHaveCount(0);
});

test('hors ligne dans la coque : « Hors connexion » et « Aller au contenu » reste le premier arrêt clavier', async ({
  page,
  context,
  request,
}) => {
  await signIn(page, request, 'EDITOR');
  await context.setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: OFFLINE })).toBeVisible();
  await expectNoHorizontalScroll(page, 'coque hors ligne');
  await verifyAccessibility(page, 'coque hors ligne');

  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Aller au contenu' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await context.setOffline(false);
});
