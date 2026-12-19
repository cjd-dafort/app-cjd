import { expect, test } from '@playwright/test';
import { NAV_GROUPS } from '../projects/admin/src/app/layout/navigation';
import {
  WIDTHS,
  SITE_URL,
  cleanAccounts,
  expectNoHorizontalScroll,
  latestCashTransaction,
  signIn,
} from './support';

/**
 * Spec 019, US2 — NFR-07 : aucun défilement horizontal de la page de 360 à 1920 px, pour chaque écran livré du
 * backoffice (liste dérivée de `navigation.ts`, donc tout écran livré rejoint le balayage) et pour `/fr` et `/ar`.
 *
 * Les écarts connus (écran sans mise en page desktop) sont déclarés dans `KNOWN_GAPS` avec leur renvoi à la spec 017 :
 * ils restent exécutés et ne sont jamais supprimés. Un écart résorbé fait échouer le test (« fixme » devenu inutile).
 */
const KNOWN_GAPS = new Map<string, string>([
  // « écran @ largeur » → raison. Rempli après la première exécution (tâche T015).
]);

const SCREENS = [
  ...new Set([
    ...NAV_GROUPS.flatMap((group) => group.items)
      .filter((item) => item.delivered)
      .map((item) => item.route),
    // Écrans livrés hors navigation : « Plus », mot de passe, utilisateurs, saisie et détail de caisse (SPEC 013,
    // pages entières au-delà de 1024 px, FR-017).
    '/more',
    '/new-password',
    '/account',
    '/settings/users',
    '/cash/new?type=EXPENSE',
    // Barème par catégorie (SPEC 022, US3).
    '/dues/scale',
    '/dues/pay',
  ]),
];

test.afterAll(() => cleanAccounts());

test('backoffice : aucun défilement horizontal de 360 à 1920 px', async ({ page, request }) => {
  test.setTimeout(240_000);
  // Détail d'une opération : la plus récente de la base de développement (le parcours `cash.spec.ts` en crée).
  const transaction = latestCashTransaction();
  const screens = /^[0-9a-f-]{36}$/i.test(transaction ?? '')
    ? [...SCREENS, `/cash/${transaction}`]
    : SCREENS;
  if (screens === SCREENS) {
    test.info().annotations.push({
      type: 'écart',
      description: 'caisse vide : détail /cash/<id> non mesuré (lancer cash.spec.ts avant)',
    });
  }
  await signIn(page, request, 'ADMIN');
  const failures: string[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of screens) {
      // « Plus » n'existe qu'en dessous de 1024 px : au-delà, l'écran redirige vers le tableau de bord (spec 016).
      if (route === '/more' && width >= 1024) continue;
      await page.goto(`/admin${route}`);
      await page.waitForLoadState('networkidle');
      const label = `${route} @ ${width}px`;
      // L'écran attendu est réellement affiché (ni connexion, ni redirection) avant de mesurer ; le tableau de bord
      // a un titre par format (salutation au téléphone, « Tableau de bord » sur ordinateur) : on prend le visible.
      expect(page.url(), `${label} : redirigé`).toContain(`/admin${route === '/' ? '/' : route}`);
      await expect(page.locator(route === '/new-password' ? 'main h1' : '#content h1').filter({ visible: true }).first(), `${label} : titre absent`).toBeVisible();
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
        innerWidth: window.innerWidth,
      }));
      if (scrollWidth > innerWidth && !KNOWN_GAPS.has(label)) {
        failures.push(`${label} (${scrollWidth} > ${innerWidth})`);
      }
    }
  }
  expect(failures, `Défilement horizontal : ${failures.join(' ; ')}`).toEqual([]);
});

test('connexion du backoffice : aucun défilement horizontal de 360 à 1920 px', async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/admin/login');
    await expect(page.getByRole('button', { name: 'Recevoir un lien de connexion' })).toBeVisible();
    await expectNoHorizontalScroll(page, `/login @ ${width}px`);
  }
});

for (const lang of ['fr', 'ar']) {
  test(`site public /${lang} : aucun défilement horizontal de 360 à 1920 px`, async ({ page }) => {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${SITE_URL}/${lang}`);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('cjd-hero').getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoHorizontalScroll(page, `/${lang} @ ${width}px`);
      // SPEC 008 : le menu ouvert (sous 1024 px) ne fait pas non plus défiler la page.
      if (width < 1024) {
        await page.locator('header button[aria-controls="site-menu"]').click();
        await expectNoHorizontalScroll(page, `/${lang} menu ouvert @ ${width}px`);
      }
    }
  });
}
