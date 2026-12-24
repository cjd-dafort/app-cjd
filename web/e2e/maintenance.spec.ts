import { expect, test } from '@playwright/test';
import { execFileSync, spawnSync } from 'node:child_process';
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
    .maintenance as Record<'title' | 'message' | 'whatsapp' | 'placeholder', string>;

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
  await expect(page.getByRole('main')).toContainText(fr.placeholder);
  await expect(page.getByRole('main')).toContainText(ar.placeholder);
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

/** Lance la construction et rend tout ce qu'elle écrit dans les journaux. */
function buildLog(settingsUrl: string): string {
  const run = spawnSync(process.execPath, ['scripts/build-maintenance.mjs'], {
    cwd: web,
    env: { ...process.env, CJD_SETTINGS_URL: settingsUrl },
    encoding: 'utf-8',
  });
  expect(run.status, 'la construction n’échoue pas').toBe(0);
  return run.stdout + run.stderr;
}

test('adresse des paramètres : seul https est lu, et l’adresse n’est jamais journalisée', () => {
  for (const url of ['http://secret.invalid/x', 'file:///secret', 'secret pas une adresse']) {
    const log = buildLog(url);
    expect(log).toContain('refusée');
    expect(log).not.toContain('secret');
  }
  // Panne réseau (nom réservé .invalid) : seul le nom de l'erreur est écrit.
  const log = buildLog('https://secret.invalid/settings');
  expect(log).toContain('paramètres illisibles (TypeError)');
  expect(log).not.toContain('secret');
});

test('adresse des paramètres : redirection refusée, seuls le nom et le statut sont journalisés', async () => {
  const { mainPhone } = await import('../scripts/maintenance-phone.mjs');
  const logged: string[] = [];
  const original = console.warn;
  console.warn = (message: string) => void logged.push(message);
  try {
    let options: RequestInit | undefined;
    const failing = async (_url: string, init: RequestInit) => {
      options = init;
      throw new TypeError('secret dans le message');
    };
    expect(await mainPhone('https://example.invalid/', failing)).toBeNull();
    expect(options?.redirect).toBe('error');
    const unavailable = async () => new Response('secret', { status: 503 });
    expect(await mainPhone('https://example.invalid/', unavailable)).toBeNull();
  } finally {
    console.warn = original;
  }
  expect(logged.join('\n')).toContain('TypeError');
  expect(logged.join('\n')).toContain('réponse 503');
  expect(logged.join('\n')).not.toContain('secret');
});

test('page de maintenance : un numéro invalide donne le repère', async ({ page }) => {
  build(settings('123'));
  await page.goto(PAGE);

  await expect(page.getByRole('main')).toContainText('[À CONFIRMER]');
  await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
});
