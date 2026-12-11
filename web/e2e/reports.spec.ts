import { Browser, Page, expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, signIn, verifyAccessibility } from './support';

/**
 * SPEC 015, US1 — Bilan de l'exercice, en format mobile ET desktop : le trésorier ouvre Rapports, lit les quatre chiffres,
 * le graphique mensuel et son alternative texte, change d'exercice ; aucun défilement horizontal ; un éditeur ne voit pas
 * l'entrée. Pile de développement requise (voir playwright.config.ts). Le parcours ne crée aucune opération.
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;

async function newSession(browser: Browser, role: 'ADMIN' | 'EDITOR' | 'TREASURER'): Promise<Page> {
  const use = test.info().project.use;
  const context = await browser.newContext({
    baseURL: use.baseURL,
    viewport: use.viewport,
    isMobile: use.isMobile,
    hasTouch: use.hasTouch,
    locale: 'fr-FR',
  });
  const page = await context.newPage();
  await signIn(page, context.request, role);
  return page;
}

test('le trésorier lit le bilan et change d’exercice', async ({ browser }) => {
  const treasurer = await newSession(browser, 'TREASURER');
  await treasurer.goto('/admin/reports');
  await expect(treasurer.getByRole('heading', { level: 1 })).toContainText('Rapports');
  const year = treasurer.getByLabel('Exercice');
  await expect(year).toContainText(`Exercice ${YEAR}-${YEAR + 1} (en cours)`);
  for (const label of ['Recettes', 'Dépenses']) {
    await expect(
      treasurer.locator('ui-stat-tile').filter({ hasText: label }).first(),
    ).toBeVisible();
  }
  await expect(treasurer.getByText('Exercice non clôturé')).toBeVisible();
  await expect(
    treasurer.getByRole('group', { name: /Recettes et dépenses par mois/ }),
  ).toBeVisible();
  await treasurer.getByRole('button', { name: 'Voir les montants par mois' }).click();
  await expect(treasurer.locator('ui-month-bars tbody tr')).toHaveCount(12);
  await expect(treasurer.getByRole('heading', { name: 'Soldes par compte' })).toBeVisible();
  await verifyAccessibility(treasurer, 'Rapports');
  await expectNoHorizontalScroll(treasurer, 'Rapports');

  const options = await year.locator('option').count();
  if (options > 1) {
    const response = treasurer.waitForResponse((r) =>
      r.url().includes('/api/admin/reports/annual'),
    );
    await year.selectOption({ index: 1 });
    expect((await response).status()).toBe(200);
    await expect(treasurer.getByText('Exercice non clôturé')).toHaveCount(0);
  }
});

test('un éditeur ne voit pas l’entrée Rapports', async ({ browser }) => {
  const editor = await newSession(browser, 'EDITOR');
  await editor.goto('/admin/more');
  await expect(editor.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(editor.getByRole('link', { name: 'Rapports' })).toHaveCount(0);
});
