import { Browser, APIRequestContext, Page, expect, test } from '@playwright/test';
import {
  addressUnique,
  createAccount,
  lastEmail,
  ipFake,
  cleanAccounts,
  verifyAccessibility,
} from './support';

/**
 * US1 (spec 003) — Ajouter une photo depuis le téléphone : choix d'une photo de plusieurs Mo, progression, aperçu,
 * refus clair d'un fichier trop lourd, « Réessayer » après une coupure de connexion. Le parcours passe par la page
 * d'essai du backoffice (`/admin/essai-medias`, développement seulement) : les écrans de contenu viennent plus tard.
 * L'API doit tourner avec `CJD_COOKIE_SECURE=false CJD_MEDIAS_SERVIR=true` pour que les aperçus s'affichent.
 */
test.afterAll(() => {
  cleanAccounts();
});

async function connectEditor(browser: Browser, request: APIRequestContext): Promise<Page> {
  const address = addressUnique();
  createAccount(address, 'EDITOR', 'Éditeur de test');
  const context = await browser.newContext({
    extraHTTPHeaders: { 'X-Forwarded-For': ipFake() },
    ...(test.info().project.use as object),
  });
  const page = await context.newPage();
  await page.goto('/admin/login');
  await page.getByLabel('Adresse e-mail').fill(address);
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await page.goto((await lastEmail(request, address)).link);
  await expect(page).toHaveURL(/\/admin\/$/);
  return page;
}

/** Photo de téléphone fabriquée par le navigateur : ~12 Mpx avec un grain de capteur, plusieurs Mo en JPEG. */
async function photoDePhone(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 4000;
    canvas.height = 3000;
    const context = canvas.getContext('2d')!;
    const gradient = context.createLinearGradient(0, 0, 4000, 3000);
    gradient.addColorStop(0, '#3a6ea5');
    gradient.addColorStop(1, '#f5b400');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 4000, 3000);
    const grain = context.getImageData(0, 0, 4000, 3000);
    for (let i = 0; i < grain.data.length; i += 4) {
      const noise = (Math.random() - 0.5) * 60;
      grain.data[i] += noise;
      grain.data[i + 1] += noise;
      grain.data[i + 2] += noise;
    }
    context.putImageData(grain, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.95).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

test('un membre du bureau ajoute une photo de téléphone à une action', async ({
  browser,
  request,
}) => {
  const page = await connectEditor(browser, request);
  await page.goto('/admin/trial-media');
  const section = page.locator('[data-slot="ACTION"]');
  const field = section.locator('input[type=file]');
  await expect(section.getByText('JPEG, PNG ou WebP, 15 Mo au plus.')).toBeVisible();
  await verifyAccessibility(page, 'essai des médias, avant envoi');

  // Une photo de plusieurs Mo : envoyée, aperçu affiché, légende avec le poids servi sur mobile.
  const photo = await photoDePhone(page);
  expect(photo.length).toBeGreaterThan(3 * 1024 * 1024);
  await field.setInputFiles({ name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: photo });
  await expect(section.getByText(/Compressée automatiquement \(≈ \d+ Ko\)/)).toBeVisible({
    timeout: 60_000,
  });
  const preview = section.locator('ui-media-picker img');
  await expect(preview).toBeVisible();
  await expect
    .poll(() => preview.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  // Rendu comme sur le site : <picture> avec WebP et JPEG.
  await expect(
    section.locator('[data-testid=rendered] picture source[type="image/webp"]'),
  ).toHaveCount(1);
  await verifyAccessibility(page, 'essai des médias, photo envoyée');

  // Fichier trop lourd : refusé tout de suite avec un message clair, sans rien envoyer.
  let calls = 0;
  await page.route('**/api/admin/media', (route) => {
    calls++;
    return route.continue();
  });
  await field.setInputFiles({
    name: 'large.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.alloc(16 * 1024 * 1024),
  });
  await expect(section.getByRole('alert')).toContainText('Le fichier dépasse 15 Mo');
  expect(calls).toBe(0);

  // Fichier qui n'est pas une image : refusé aussi.
  await field.setInputFiles({
    name: 'note.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('bonjour'),
  });
  await expect(section.getByRole('alert')).toContainText('n’est pas une image acceptée');
  await page.unroute('**/api/admin/media');
});

test('une coupure de connexion pendant l’envoi propose « Réessayer »', async ({
  browser,
  request,
}) => {
  const page = await connectEditor(browser, request);
  await page.goto('/admin/trial-media');
  const section = page.locator('[data-slot="PORTRAIT"]');
  const small = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 600;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#0a2a5e';
    context.fillRect(0, 0, 600, 600);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });

  // La connexion coupe : « Réessayer » apparaît.
  await page.route('**/api/admin/media', (route) => route.abort('connectionfailed'));
  await section.locator('input[type=file]').setInputFiles({
    name: 'portrait.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(small, 'base64'),
  });
  const retry = section.getByRole('button', { name: 'Réessayer' });
  await expect(retry).toBeVisible();
  await expect(section.getByRole('alert')).toContainText('connexion');

  // La connexion revient : le même fichier repart sans être rechoisi.
  await page.unroute('**/api/admin/media');
  await retry.click();
  await expect(section.getByText(/Compressée automatiquement/)).toBeVisible({ timeout: 30_000 });
  await expect(section.getByRole('button', { name: 'Réessayer' })).toHaveCount(0);
});

test('SC-003 : ajouter et décrire une photo depuis le téléphone prend moins de 2 minutes', async ({
  browser,
  request,
}) => {
  const page = await connectEditor(browser, request);
  await page.goto('/admin/trial-media');
  const start = Date.now();
  const section = page.locator('[data-slot="ACTION"]');
  const photo = await photoDePhone(page);

  await section
    .locator('input[type=file]')
    .setInputFiles({ name: 'IMG_0002.jpg', mimeType: 'image/jpeg', buffer: photo });
  const french = section.getByLabel('Description de la photo (français)');
  await expect(french).toBeVisible({ timeout: 60_000 });
  await expect(section.getByText('Description manquante')).toBeVisible();

  await french.fill('Les jeunes du club réunis devant le foyer');
  await french.blur();
  await expect(section.getByText('Description manquante')).toHaveCount(0);
  const arabic = section.getByLabel('Description de la photo (arabe)');
  await arabic.fill('شباب النادي مجتمعون أمام الدار');
  await arabic.blur();
  await expect(section.getByText('Enregistrement de la description…')).toHaveCount(0);
  await verifyAccessibility(page, 'essai des médias, photo décrite');

  expect(Date.now() - start).toBeLessThan(2 * 60 * 1000);
});

/** Petite image JPEG fabriquée dans le navigateur, déposée par un vrai `DataTransfer`. */
async function dropHandle(page: Page, name: string, type: string) {
  return page.evaluateHandle(
    async ({ name, type }) => {
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 600;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#3a6ea5';
      context.fillRect(0, 0, 800, 600);
      const blob: Blob = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.9),
      );
      const transfer = new DataTransfer();
      transfer.items.add(new File([blob], name, { type }));
      return transfer;
    },
    { name, type },
  );
}

test('spec 017 : glisser-déposer une image dans le sélecteur, refus d’un faux fichier', async ({
  browser,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'le glisser-déposer est un geste de souris');
  const start = Date.now();
  const page = await connectEditor(browser, request);
  await page.goto('/admin/trial-media');
  const section = page.locator('[data-slot="ACTION"]');
  const zone = section.getByTestId('dropzone');
  await expect(section.getByText('Glissez une image ici ou choisissez un fichier.')).toBeVisible();

  // Un faux fichier est refusé comme par le bouton, sans rien envoyer.
  let calls = 0;
  await page.route('**/api/admin/media', (route) => {
    calls++;
    return route.continue();
  });
  await zone.dispatchEvent('drop', {
    dataTransfer: await dropHandle(page, 'note.pdf', 'application/pdf'),
  });
  await expect(section.getByRole('alert')).toContainText('n’est pas une image acceptée');
  expect(calls).toBe(0);
  await page.unroute('**/api/admin/media');

  // Une image déposée est envoyée et affichée comme si elle avait été choisie.
  await zone.dispatchEvent('dragover', {
    dataTransfer: await dropHandle(page, 'photo.jpg', 'image/jpeg'),
  });
  await expect(zone).toHaveAttribute('data-dragging', 'true');
  await zone.dispatchEvent('drop', {
    dataTransfer: await dropHandle(page, 'photo.jpg', 'image/jpeg'),
  });
  await expect(section.getByLabel('Description de la photo (français)')).toBeVisible({
    timeout: 60_000,
  });
  await expect(zone).toHaveAttribute('data-dragging', 'false');
  await verifyAccessibility(page, 'essai des médias, photo déposée');
  // SC-002 : ajouter une photo par glisser-déposer tient largement dans les 2 minutes.
  expect(Date.now() - start).toBeLessThan(2 * 60 * 1000);
});

test('spec 017 : recadrer la photo au clavier seul (flèches, + et −, validation)', async ({
  browser,
  request,
}) => {
  const page = await connectEditor(browser, request);
  await page.goto('/admin/trial-media');
  const section = page.locator('[data-slot="ACTION"]');
  await section.locator('input[type=file]').setInputFiles({
    name: 'IMG_0003.jpg',
    mimeType: 'image/jpeg',
    buffer: await photoDePhone(page),
  });
  await expect(section.getByLabel('Description de la photo (français)')).toBeVisible({
    timeout: 60_000,
  });

  await section.getByRole('button', { name: 'Recadrer' }).press('Enter');
  const dialog = page.getByRole('dialog', { name: /Recadrer (la|une) photo/ });
  await expect(dialog).toBeVisible();

  // Tout se fait au clavier (SPEC 003.1) : la scène reçoit le focus, les touches déplacent l'image et zooment.
  const scene = dialog.getByTestId('scene');
  await scene.focus();
  const zoom = dialog.getByLabel(/Zoom/);
  await scene.press('+');
  await scene.press('+');
  await expect(zoom).toHaveValue('120');
  await scene.press('ArrowRight');
  await scene.press('Shift+ArrowDown');
  await scene.press('-');
  await expect(zoom).toHaveValue('110');
  await expect(dialog.getByText('Zoom · 110 %')).toBeVisible();
  await verifyAccessibility(page, 'recadrage au clavier');

  // Validation au clavier : le cadrage est enregistré (requête de recadrage) et la fenêtre se ferme.
  const saved = page.waitForResponse(
    (r) => r.url().includes('/api/admin/media/') && r.request().method() === 'PATCH',
  );
  await dialog.getByRole('button', { name: 'Appliquer le recadrage' }).press('Enter');
  expect((await saved).ok()).toBe(true);
  await expect(dialog).toBeHidden();
});
