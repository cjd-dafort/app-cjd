import { APIRequestContext, Browser, Page, expect, test } from '@playwright/test';
import {
  adresseUnique,
  creerCompte,
  dernierEmail,
  ecrireParametre,
  ipFictive,
  lireParametre,
  nettoyerComptes,
  verifierAccessibilite,
} from './support';

/**
 * US1 et US2 — Numéros de don, coordonnées et réseaux (spec 002) : l'administrateur saisit Bankily puis Masrvi, voit un numéro invalide
 * refusé, et l'API publique renvoie le numéro enregistré. La base de développement est partagée : on restaure les
 * valeurs des paramètres touchés à la fin.
 */
const CLES = ['don_bankily', 'don_masrvi', 'tel_principal', 'youtube', 'logo'];
const initiales: Record<string, string | null> = {};

test.beforeAll(() => {
  for (const cle of CLES) {
    initiales[cle] = lireParametre(cle);
  }
});

test.afterAll(() => {
  for (const cle of CLES) {
    ecrireParametre(cle, initiales[cle]);
  }
  nettoyerComptes();
});

async function connecterAdmin(browser: Browser, request: APIRequestContext): Promise<Page> {
  const admin = adresseUnique();
  creerCompte(admin, 'ADMIN', 'Administrateur de test');
  const contexte = await browser.newContext({
    extraHTTPHeaders: { 'X-Forwarded-For': ipFictive() },
    ...(test.info().project.use as object),
  });
  const page = await contexte.newPage();
  await page.goto('/admin/connexion');
  await page.getByLabel('Adresse e-mail').fill(admin);
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await page.goto((await dernierEmail(request, admin)).lien);
  await expect(page).toHaveURL(/\/admin\/$/);
  return page;
}

test('l\'administrateur renseigne les numéros de don', async ({ browser, request }) => {
  const debut = Date.now();
  const page = await connecterAdmin(browser, request);

  await page.getByRole('link', { name: 'Paramètres du site' }).click();
  await expect(page).toHaveURL(/\/admin\/parametres$/);
  await expect(page.getByRole('heading', { name: 'Paramètres du site' })).toBeVisible();
  await verifierAccessibilite(page, 'écran des paramètres');

  // Numéro invalide : refusé, message exact, saisie conservée, focus sur le champ.
  await page.getByLabel('Numéro Bankily').fill('2233');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Le numéro doit contenir 8 chiffres')).toBeVisible();
  await expect(page.getByLabel('Numéro Bankily')).toBeFocused();
  await expect(page.getByLabel('Numéro Bankily')).toHaveValue('2233');
  await verifierAccessibilite(page, 'écran des paramètres avec une erreur');

  // Numéros valides (formats variés) : enregistrés, normalisés en 8 chiffres.
  await page.getByLabel('Numéro Bankily').fill('22 33 44 55');
  await page.getByLabel('Numéro Masrvi').fill('+222 33-44-55-66');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Paramètres enregistrés.')).toBeVisible();
  await expect(page.getByLabel('Numéro Bankily')).toHaveValue('22334455');
  await expect(page.getByLabel('Numéro Masrvi')).toHaveValue('33445566');

  // SC-001 (indicatif) : tout le parcours de saisie tient en moins de 2 minutes.
  expect(Date.now() - debut).toBeLessThan(120_000);

  // Le site public les voit : l'API publique renvoie les numéros dans les deux langues.
  for (const langue of ['fr', 'ar']) {
    const reponse = await request.get(`/api/public/parametres?lang=${langue}`, {
      baseURL: process.env['E2E_API_URL'] ?? 'http://localhost:8080',
    });
    expect(reponse.ok()).toBe(true);
    const { parametres } = (await reponse.json()) as { parametres: Record<string, { valeur?: string; affichage?: string }> };
    expect(parametres['don_bankily']).toEqual({ valeur: '22334455', affichage: '22 33 44 55' });
    expect(parametres['don_masrvi']).toEqual({ valeur: '33445566', affichage: '33 44 55 66' });
  }
});

type Publics = Record<string, { valeur?: string; affichage?: string; repere?: string }>;

async function publics(request: APIRequestContext, langue: string): Promise<Publics> {
  const reponse = await request.get(`/api/public/parametres?lang=${langue}`, {
    baseURL: process.env['E2E_API_URL'] ?? 'http://localhost:8080',
  });
  expect(reponse.ok()).toBe(true);
  return ((await reponse.json()) as { parametres: Publics }).parametres;
}

test('l\'administrateur met à jour le téléphone principal et retire YouTube', async ({ browser, request }) => {
  const page = await connecterAdmin(browser, request);
  await page.goto('/admin/parametres');

  // Téléphone principal (utilisé pour le lien WhatsApp du site) et chaîne YouTube.
  await page.getByLabel('Téléphone principal (WhatsApp)').fill('+222 44 55 66 77');
  await page.getByLabel('YouTube').fill('youtube.com/@club-de-test');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Paramètres enregistrés.')).toBeVisible();
  await expect(page.getByLabel('Téléphone principal (WhatsApp)')).toHaveValue('44556677');
  await expect(page.getByLabel('YouTube')).toHaveValue('https://youtube.com/@club-de-test');

  const avant = await publics(request, 'fr');
  expect(avant['tel_principal']).toEqual({ valeur: '44556677', affichage: '44 55 66 77' });
  expect(avant['youtube']).toEqual({ valeur: 'https://youtube.com/@club-de-test' });

  // YouTube vidé : l'icône disparaît du site (la clé n'est plus dans la réponse publique).
  await page.getByLabel('YouTube').fill('');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Paramètres enregistrés.')).toBeVisible();
  expect(await publics(request, 'fr')).not.toHaveProperty('youtube');
  expect(await publics(request, 'ar')).not.toHaveProperty('youtube');

  // Un lien Facebook saisi dans le champ LinkedIn : enregistré avec un avertissement, sans blocage.
  const valeurLinkedin = lireParametre('linkedin');
  try {
    await page.getByLabel('LinkedIn').fill('facebook.com/club-de-test');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('LinkedIn : Ce lien ne semble pas être une page LinkedIn')).toBeVisible();
    await expect(page.getByLabel('LinkedIn')).toHaveValue('https://facebook.com/club-de-test');
  } finally {
    ecrireParametre('linkedin', valeurLinkedin);
  }
});

/** PNG 1×1 valide (octets fixes) : suffit à tester le téléversement de bout en bout. */
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

test('l\'administrateur téléverse le logo, et un faux fichier est refusé', async ({ browser, request }) => {
  const page = await connecterAdmin(browser, request);
  await page.goto('/admin/parametres');

  // Un fichier texte renommé en .png : refusé, message clair, rien ne change.
  await page.getByLabel('Logo').setInputFiles({ name: 'faux.png', mimeType: 'image/png', buffer: Buffer.from('pas une image') });
  await expect(page.getByText('Le logo doit être une image PNG ou JPEG.')).toBeVisible();
  expect(lireParametre('logo')).toBe(initiales['logo']);

  // Un vrai PNG : le logo est remplacé, l'aperçu s'affiche, l'API publique donne son URL.
  await page.getByLabel('Logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG_1X1 });
  await expect(page.getByText('Logo remplacé.')).toBeVisible();
  await expect(page.getByAltText('Logo actuel de l’association')).toBeVisible();
  const cle = lireParametre('logo');
  expect(cle).toMatch(/^logo\/[0-9a-f-]{36}\.png$/);
  const { logo } = await publics(request, 'fr');
  expect(logo).toEqual({ valeur: `/media/${cle}` });
});
