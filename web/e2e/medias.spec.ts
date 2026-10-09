import { Browser, APIRequestContext, Page, expect, test } from '@playwright/test';
import { adresseUnique, creerCompte, dernierEmail, ipFictive, nettoyerComptes, verifierAccessibilite } from './support';

/**
 * US1 (spec 003) — Ajouter une photo depuis le téléphone : choix d'une photo de plusieurs Mo, progression, aperçu,
 * refus clair d'un fichier trop lourd, « Réessayer » après une coupure de connexion. Le parcours passe par la page
 * d'essai du backoffice (`/admin/essai-medias`, développement seulement) : les écrans de contenu viennent plus tard.
 * L'API doit tourner avec `CJD_COOKIE_SECURE=false CJD_MEDIAS_SERVIR=true` pour que les aperçus s'affichent.
 */
test.afterAll(() => {
  nettoyerComptes();
});

async function connecterEditeur(browser: Browser, request: APIRequestContext): Promise<Page> {
  const adresse = adresseUnique();
  creerCompte(adresse, 'EDITEUR', 'Éditeur de test');
  const contexte = await browser.newContext({
    extraHTTPHeaders: { 'X-Forwarded-For': ipFictive() },
    ...(test.info().project.use as object),
  });
  const page = await contexte.newPage();
  await page.goto('/admin/connexion');
  await page.getByLabel('Adresse e-mail').fill(adresse);
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await page.goto((await dernierEmail(request, adresse)).lien);
  await expect(page).toHaveURL(/\/admin\/$/);
  return page;
}

/** Photo de téléphone fabriquée par le navigateur : ~12 Mpx avec un grain de capteur, plusieurs Mo en JPEG. */
async function photoDeTelephone(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canevas = document.createElement('canvas');
    canevas.width = 4000;
    canevas.height = 3000;
    const contexte = canevas.getContext('2d')!;
    const degrade = contexte.createLinearGradient(0, 0, 4000, 3000);
    degrade.addColorStop(0, '#3a6ea5');
    degrade.addColorStop(1, '#f5b400');
    contexte.fillStyle = degrade;
    contexte.fillRect(0, 0, 4000, 3000);
    const grain = contexte.getImageData(0, 0, 4000, 3000);
    for (let i = 0; i < grain.data.length; i += 4) {
      const bruit = (Math.random() - 0.5) * 60;
      grain.data[i] += bruit;
      grain.data[i + 1] += bruit;
      grain.data[i + 2] += bruit;
    }
    contexte.putImageData(grain, 0, 0);
    return canevas.toDataURL('image/jpeg', 0.95).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

test('un membre du bureau ajoute une photo de téléphone à une action', async ({ browser, request }) => {
  const page = await connecterEditeur(browser, request);
  await page.goto('/admin/essai-medias');
  const section = page.locator('[data-emplacement="ACTION"]');
  const champ = section.locator('input[type=file]');
  await expect(section.getByText('JPEG, PNG ou WebP, 15 Mo au plus.')).toBeVisible();
  await verifierAccessibilite(page, 'essai des médias, avant envoi');

  // Une photo de plusieurs Mo : envoyée, aperçu affiché, légende avec le poids servi sur mobile.
  const photo = await photoDeTelephone(page);
  expect(photo.length).toBeGreaterThan(3 * 1024 * 1024);
  await champ.setInputFiles({ name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: photo });
  await expect(section.getByText(/Compressée automatiquement \(≈ \d+ Ko\)/)).toBeVisible({ timeout: 60_000 });
  const apercu = section.locator('cjd-media-picker img');
  await expect(apercu).toBeVisible();
  await expect.poll(() => apercu.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  // Rendu comme sur le site : <picture> avec WebP et JPEG.
  await expect(section.locator('[data-testid=rendu] picture source[type="image/webp"]')).toHaveCount(1);
  await verifierAccessibilite(page, 'essai des médias, photo envoyée');

  // Fichier trop lourd : refusé tout de suite avec un message clair, sans rien envoyer.
  let appels = 0;
  await page.route('**/api/admin/medias', (route) => {
    appels++;
    return route.continue();
  });
  await champ.setInputFiles({ name: 'gros.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(16 * 1024 * 1024) });
  await expect(section.getByRole('alert')).toContainText('Le fichier dépasse 15 Mo');
  expect(appels).toBe(0);

  // Fichier qui n'est pas une image : refusé aussi.
  await champ.setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('bonjour') });
  await expect(section.getByRole('alert')).toContainText('n’est pas une image acceptée');
  await page.unroute('**/api/admin/medias');
});

test('une coupure de connexion pendant l’envoi propose « Réessayer »', async ({ browser, request }) => {
  const page = await connecterEditeur(browser, request);
  await page.goto('/admin/essai-medias');
  const section = page.locator('[data-emplacement="PORTRAIT"]');
  const petite = await page.evaluate(() => {
    const canevas = document.createElement('canvas');
    canevas.width = 600;
    canevas.height = 600;
    const contexte = canevas.getContext('2d')!;
    contexte.fillStyle = '#0a2a5e';
    contexte.fillRect(0, 0, 600, 600);
    return canevas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });

  // La connexion coupe : « Réessayer » apparaît.
  await page.route('**/api/admin/medias', (route) => route.abort('connectionfailed'));
  await section.locator('input[type=file]').setInputFiles({
    name: 'portrait.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(petite, 'base64'),
  });
  const reessayer = section.getByRole('button', { name: 'Réessayer' });
  await expect(reessayer).toBeVisible();
  await expect(section.getByRole('alert')).toContainText('connexion');

  // La connexion revient : le même fichier repart sans être rechoisi.
  await page.unroute('**/api/admin/medias');
  await reessayer.click();
  await expect(section.getByText(/Compressée automatiquement/)).toBeVisible({ timeout: 30_000 });
  await expect(section.getByRole('button', { name: 'Réessayer' })).toHaveCount(0);
});

test('SC-003 : ajouter et décrire une photo depuis le téléphone prend moins de 2 minutes', async ({ browser, request }) => {
  const page = await connecterEditeur(browser, request);
  await page.goto('/admin/essai-medias');
  const debut = Date.now();
  const section = page.locator('[data-emplacement="ACTION"]');
  const photo = await photoDeTelephone(page);

  await section.locator('input[type=file]').setInputFiles({ name: 'IMG_0002.jpg', mimeType: 'image/jpeg', buffer: photo });
  const francais = section.getByLabel('Description de la photo (français)');
  await expect(francais).toBeVisible({ timeout: 60_000 });
  await expect(section.getByText('Description manquante')).toBeVisible();

  await francais.fill('Les jeunes du club réunis devant le foyer');
  await francais.blur();
  await expect(section.getByText('Description manquante')).toHaveCount(0);
  const arabe = section.getByLabel('Description de la photo (arabe)');
  await arabe.fill('شباب النادي مجتمعون أمام الدار');
  await arabe.blur();
  await expect(section.getByText('Enregistrement de la description…')).toHaveCount(0);
  await verifierAccessibilite(page, 'essai des médias, photo décrite');

  expect(Date.now() - debut).toBeLessThan(2 * 60 * 1000);
});
