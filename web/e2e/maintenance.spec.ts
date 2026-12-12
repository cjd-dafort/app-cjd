import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WIDTHS, expectNoHorizontalScroll, verifyAccessibility } from './support';

/**
 * SPEC 012, FR-026 et US1-4 : page de maintenance servie par Caddy (503) pendant une bascule de version.
 * Page statique générée par `scripts/build-maintenance.mjs` (appelé par `global-setup.ts`) : tourne dans les projets
 * `mobile` et `desktop` (constitution II), et balaie elle-même les largeurs de 360 à 1920 px.
 */
const web = join(__dirname, '..');
const PAGE = pathToFileURL(join(web, 'dist/maintenance/index.html')).href;
const dictionary = (lang: 'fr' | 'ar') =>
  JSON.parse(readFileSync(join(web, `projects/site/src/i18n/${lang}.json`), 'utf-8'))
    .maintenance as Record<'title' | 'message' | 'retry', string>;

test('page de maintenance : bilingue, accessible, autonome, sans défilement horizontal', async ({
  page,
}) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('file:')) external.push(request.url());
  });

  await page.goto(PAGE);

  for (const lang of ['fr', 'ar'] as const) {
    const texts = dictionary(lang);
    const block = page.locator(`section[lang="${lang}"]`);
    await expect(block).toHaveCount(1);
    if (lang === 'ar') await expect(block).toHaveAttribute('dir', 'rtl');
    await expect(block.getByRole('heading')).toHaveText(texts.title);
    await expect(block.locator('p')).toHaveText(texts.message);
    await expect(block.getByRole('link')).toHaveText(texts.retry);
  }
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');

  await verifyAccessibility(page, 'page de maintenance');

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expectNoHorizontalScroll(page, `maintenance @ ${width} px`);
  }

  expect(external, 'aucune requête hors de la page').toEqual([]);
});
