import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WIDTHS, expectNoHorizontalScroll, verifyAccessibility } from './support';

/**
 * SPEC 008.2 et SPEC 012 (FR-026) : page de maintenance servie par Caddy (503).
 * Page statique générée par `scripts/build-maintenance.mjs` (appelé par `global-setup.ts`) : tourne dans les projets
 * `mobile` et `desktop` (constitution II), et balaie elle-même les largeurs de 360 à 1920 px.
 */
const web = join(__dirname, '..');
const PAGE = pathToFileURL(join(web, 'dist/maintenance/index.html')).href;
const dictionary = (lang: 'fr' | 'ar') =>
  JSON.parse(readFileSync(join(web, `projects/site/src/i18n/${lang}.json`), 'utf-8'))
    .maintenance as Record<'title' | 'message' | 'whatsapp', string>;

/** Construit la page avec une réponse « paramètres » donnée (URL `data:`, aucun serveur ni numéro réel). */
function build(settingsUrl: string): void {
  execFileSync(process.execPath, ['scripts/build-maintenance.mjs'], {
    cwd: web,
    env: { ...process.env, CJD_SETTINGS_URL: settingsUrl },
  });
}
const settings = (phone: string) =>
  `data:application/json,${encodeURIComponent(JSON.stringify({ settings: { main_phone: { value: phone } } }))}`;

test.afterAll(() => build(''));

test('page de maintenance : bilingue, accessible, autonome, sans défilement horizontal', async ({
  page,
}) => {
  build('');
  const external: string[] = [];
  page.on('request', (request) => {
    if (!/^(file|data):/.test(request.url())) external.push(request.url());
  });

  await page.goto(PAGE);

  const fr = dictionary('fr');
  const ar = dictionary('ar');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(fr.title);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(ar.title);
  await expect(page.getByRole('heading', { level: 2 })).toHaveAttribute('dir', 'rtl');
  await expect(page.getByText(fr.message)).toBeVisible();
  await expect(page.getByText(ar.message)).toHaveAttribute('lang', 'ar');
  await expect(page.getByRole('banner')).toContainText('C.J.D.');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  // Numéro inconnu : repère, et aucun lien WhatsApp (constitution V).
  await expect(page.getByRole('main')).toContainText('[À CONFIRMER]');
  await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);

  await verifyAccessibility(page, 'page de maintenance');

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expectNoHorizontalScroll(page, `maintenance @ ${width} px`);
  }

  expect(external, 'aucune requête hors de la page').toEqual([]);
});

test('page de maintenance : bouton WhatsApp vers le téléphone des paramètres', async ({ page }) => {
  build(settings('00 00 00 00'));
  await page.goto(PAGE);

  const button = page.getByRole('link', { name: /WhatsApp/ });
  await expect(button).toHaveAttribute('href', 'https://wa.me/22200000000');
  await expect(button).toContainText(dictionary('ar').whatsapp);
  await expect(page.getByRole('main')).not.toContainText('[À CONFIRMER]');
  await verifyAccessibility(page, 'page de maintenance avec WhatsApp');
});

test('page de maintenance : un numéro invalide donne le repère', async ({ page }) => {
  build(settings('123'));
  await page.goto(PAGE);

  await expect(page.getByRole('main')).toContainText('[À CONFIRMER]');
  await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
});
