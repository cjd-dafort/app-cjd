import { APIRequestContext, Browser, Page, expect, test } from '@playwright/test';
import {
  addressUnique,
  createAccount,
  lastEmail,
  writeSetting,
  ipFake,
  readSetting,
  cleanAccounts,
  verifyAccessibility,
  openAccountMenu,
} from './support';

/**
 * US1 et US2 — Numéros de don, coordonnées et réseaux (spec 002) : l'administrateur saisit Bankily puis Masrvi, voit un numéro invalide
 * refusé, et l'API publique renvoie le numéro enregistré. La base de développement est partagée : on restaure les
 * valeurs des paramètres touchés à la fin.
 */
const KEYS = ['donation_bankily', 'donation_masrvi', 'main_phone', 'youtube', 'logo'];
const initials: Record<string, string | null> = {};

test.beforeAll(() => {
  for (const key of KEYS) {
    initials[key] = readSetting(key);
  }
});

test.afterAll(() => {
  for (const key of KEYS) {
    writeSetting(key, initials[key]);
  }
  cleanAccounts();
});

async function connectAdmin(browser: Browser, request: APIRequestContext): Promise<Page> {
  const admin = addressUnique();
  createAccount(admin, 'ADMIN', 'Administrateur de test');
  const context = await browser.newContext({
    extraHTTPHeaders: { 'X-Forwarded-For': ipFake() },
    ...(test.info().project.use as object),
  });
  const page = await context.newPage();
  await page.goto('/admin/login');
  await page.getByLabel('Adresse e-mail').fill(admin);
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await page.goto((await lastEmail(request, admin)).link);
  await expect(page).toHaveURL(/\/admin\/$/);
  return page;
}

test("l'administrateur renseigne les numéros de don", async ({ browser, request }) => {
  const start = Date.now();
  const page = await connectAdmin(browser, request);

  await openAccountMenu(page);
  await page.getByRole('link', { name: 'Paramètres du site' }).click();
  await expect(page).toHaveURL(/\/admin\/settings$/);
  await expect(page.getByRole('heading', { name: 'Paramètres du site' })).toBeVisible();
  await verifyAccessibility(page, 'écran des paramètres');

  // Numéro invalide : refusé, message exact, saisie conservée, focus sur le champ.
  await page.getByLabel('Numéro Bankily').fill('2233');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Le numéro doit contenir 8 chiffres')).toBeVisible();
  await expect(page.getByLabel('Numéro Bankily')).toBeFocused();
  await expect(page.getByLabel('Numéro Bankily')).toHaveValue('2233');
  await verifyAccessibility(page, 'écran des paramètres avec une erreur');

  // Numéros valides (formats variés) : enregistrés, normalisés en 8 chiffres.
  await page.getByLabel('Numéro Bankily').fill('22 33 44 55');
  await page.getByLabel('Numéro Masrvi').fill('+222 33-44-55-66');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Paramètres enregistrés.')).toBeVisible();
  await expect(page.getByLabel('Numéro Bankily')).toHaveValue('22334455');
  await expect(page.getByLabel('Numéro Masrvi')).toHaveValue('33445566');

  // SC-001 (indicatif) : tout le parcours de saisie tient en moins de 2 minutes.
  expect(Date.now() - start).toBeLessThan(120_000);

  // Le site public les voit : l'API publique renvoie les numéros dans les deux langues.
  for (const language of ['fr', 'ar']) {
    const response = await request.get(`/api/public/settings?lang=${language}`, {
      baseURL: process.env['E2E_API_URL'] ?? 'http://localhost:8080',
    });
    expect(response.ok()).toBe(true);
    const { settings } = (await response.json()) as {
      settings: Record<string, { value?: string; display?: string }>;
    };
    expect(settings['donation_bankily']).toEqual({ value: '22334455', display: '22 33 44 55' });
    expect(settings['donation_masrvi']).toEqual({ value: '33445566', display: '33 44 55 66' });
  }
});

type Public = Record<string, { value?: string; display?: string; placeholder?: string }>;

async function publicItem(request: APIRequestContext, language: string): Promise<Public> {
  const response = await request.get(`/api/public/settings?lang=${language}`, {
    baseURL: process.env['E2E_API_URL'] ?? 'http://localhost:8080',
  });
  expect(response.ok()).toBe(true);
  return ((await response.json()) as { settings: Public }).settings;
}

test("l'administrateur met à jour le téléphone principal et retire YouTube", async ({
  browser,
  request,
}) => {
  const page = await connectAdmin(browser, request);
  await page.goto('/admin/settings');

  // Téléphone principal (utilisé pour le lien WhatsApp du site) et chaîne YouTube.
  await page.getByLabel('Téléphone principal (WhatsApp)').fill('+222 44 55 66 77');
  await page.getByLabel('YouTube').fill('youtube.com/@club-de-test');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Paramètres enregistrés.')).toBeVisible();
  await expect(page.getByLabel('Téléphone principal (WhatsApp)')).toHaveValue('44556677');
  await expect(page.getByLabel('YouTube')).toHaveValue('https://youtube.com/@club-de-test');

  const before = await publicItem(request, 'fr');
  expect(before['main_phone']).toEqual({ value: '44556677', display: '44 55 66 77' });
  expect(before['youtube']).toEqual({ value: 'https://youtube.com/@club-de-test' });

  // YouTube vidé : l'icône disparaît du site (la clé n'est plus dans la réponse publique).
  await page.getByLabel('YouTube').fill('');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Paramètres enregistrés.')).toBeVisible();
  expect(await publicItem(request, 'fr')).not.toHaveProperty('youtube');
  expect(await publicItem(request, 'ar')).not.toHaveProperty('youtube');

  // Un lien Facebook saisi dans le champ LinkedIn : enregistré avec un avertissement, sans blocage.
  const valueLinkedin = readSetting('linkedin');
  try {
    await page.getByLabel('LinkedIn').fill('facebook.com/club-de-test');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(
      page.getByText('LinkedIn : Ce lien ne semble pas être une page LinkedIn'),
    ).toBeVisible();
    await expect(page.getByLabel('LinkedIn')).toHaveValue('https://facebook.com/club-de-test');
  } finally {
    writeSetting('linkedin', valueLinkedin);
  }
});

/** PNG 1×1 valide (octets fixes) : suffit à tester le téléversement de bout en bout. */
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

test("l'administrateur téléverse le logo, et un faux fichier est refusé", async ({
  browser,
  request,
}) => {
  const page = await connectAdmin(browser, request);
  await page.goto('/admin/settings');

  // Un fichier texte renommé en .png : refusé, message clair, rien ne change.
  await page
    .getByLabel('Logo')
    .setInputFiles({
      name: 'fake.png',
      mimeType: 'image/png',
      buffer: Buffer.from('pas une image'),
    });
  await expect(page.getByText('Le logo doit être une image PNG ou JPEG.')).toBeVisible();
  expect(readSetting('logo')).toBe(initials['logo']);

  // Un vrai PNG : le logo est remplacé, l'aperçu s'affiche, l'API publique donne son URL.
  await page
    .getByLabel('Logo')
    .setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG_1X1 });
  await expect(page.getByText('Logo remplacé.')).toBeVisible();
  await expect(page.getByAltText('Logo actuel de l’association')).toBeVisible();
  const key = readSetting('logo');
  expect(key).toMatch(/^logo\/[0-9a-f-]{36}\.png$/);
  const { logo } = await publicItem(request, 'fr');
  expect(logo).toEqual({ value: `/media/${key}` });
});
