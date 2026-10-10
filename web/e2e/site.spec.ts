import { expect, test } from '@playwright/test';
import { verifyAccessibility } from './support';

/**
 * Spec 019, US3 — Site public de bout en bout, en mobile et en desktop (projets `site-mobile` et `site-desktop`).
 * Le contenu vient de l'API publique ; une donnée absente s'affiche en repère `[À CONFIRMER]`, jamais inventée.
 */
for (const lang of ['fr', 'ar'] as const) {
  test(`/${lang} : l'accroche, la photo et les boutons sont visibles sans défilement`, async ({
    page,
  }) => {
    await page.goto(`/${lang}`);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', lang);
    await expect(html).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');

    const viewport = page.viewportSize()!;
    const hero = page.locator('cjd-hero');
    const title = hero.getByRole('heading', { level: 1 });
    await expect(title).toBeVisible();
    // La photo est celle de l'API ; sans photo publiée, le repère [À CONFIRMER] tient sa place (rien d'inventé).
    const photo = hero.getByTestId('photo-hero');
    await expect(photo).toBeVisible();
    // Les deux boutons d'action du premier écran (SPEC 004), au premier plan, sans avoir à défiler.
    const buttons = hero.getByRole('link');
    await expect(buttons).toHaveCount(2);

    for (const element of [title, photo, buttons.nth(0), buttons.nth(1)]) {
      const box = (await element.boundingBox())!;
      expect(box.y, 'élément sous la ligne de flottaison').toBeLessThan(viewport.height);
    }
  });

  test(`/${lang} : accessibilité sans violation`, async ({ page }) => {
    await page.goto(`/${lang}`);
    await page.waitForLoadState('networkidle');
    await verifyAccessibility(page, `site /${lang}`);
  });
}
