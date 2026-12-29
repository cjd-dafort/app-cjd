import { Browser, APIRequestContext, Page, expect, test } from '@playwright/test';
import {
  addressUnique,
  cleanAccounts,
  createAccount,
  ipFake,
  lastEmail,
  verifyAccessibility,
} from './support';

/**
 * SPEC 003.1 — Recadrer une photo, en format mobile ET desktop : bannière d'accueil en 27:20 (zoom, aperçus, Centrer,
 * Réinitialiser), recadrage au clavier seul, deux cadrages pour une action mise en avant. L'API doit tourner avec
 * `CJD_COOKIE_SECURE=false CJD_MEDIA_SERVE=true` (comme `/demo-local`).
 */
test.afterAll(() => {
  cleanAccounts();
});

async function connect(
  browser: Browser,
  request: APIRequestContext,
  role: 'ADMIN' | 'EDITOR' = 'EDITOR',
): Promise<Page> {
  const address = addressUnique();
  createAccount(address, role, role === 'ADMIN' ? 'Administrateur de test' : 'Éditeur de test');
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

/** Photo de test 2400 × 1600 fabriquée par le navigateur (dégradé) : assez grande pour ne pas être « trop petite ». */
async function photo(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2400;
    canvas.height = 1600;
    const context = canvas.getContext('2d')!;
    const gradient = context.createLinearGradient(0, 0, 2400, 1600);
    gradient.addColorStop(0, '#0a2a5e');
    gradient.addColorStop(1, '#f5b400');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 2400, 1600);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

const isDesktop = () => test.info().project.name === 'desktop';
/** Page de recadrage sur ordinateur (SPEC 032), dialogue au téléphone. */
const applyName = () => (isDesktop() ? 'Utiliser ce cadrage' : 'Appliquer le recadrage');

async function noHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test('US1 : la bannière d’accueil se recadre en 27:20, zoom et aperçus, puis restitution', async ({
  browser,
  request,
}) => {
  // La page d'accueil est réservée aux administrateurs (SPEC 004).
  const page = await connect(browser, request, 'ADMIN');
  await page.goto('/admin/home-page');
  await page
    .locator('#hero-photo-file')
    .setInputFiles({ name: 'hero.jpg', mimeType: 'image/jpeg', buffer: await photo(page) });
  await expect(page.locator('#hero-photo-alt-fr, #field-alt-fr')).toBeVisible({ timeout: 60_000 });

  await page.getByRole('button', { name: 'Recadrer' }).click();
  const dialog = page.getByRole('dialog', { name: /Recadrer (la|une) photo/ });
  await expect(dialog).toBeVisible();
  // Le cadre a le format de la bannière : sur ordinateur, sur la page ; au téléphone, la scène du dialogue.
  if (!isDesktop()) {
    await expect(dialog.getByText(/Bannière d’accueil · 27:20 · glissez/)).toBeVisible();
  }
  const scene = dialog.getByTestId(isDesktop() ? 'round-frame' : 'scene');
  const box = (await scene.boundingBox())!;
  expect(Math.abs(box.height - (box.width * 20) / 27)).toBeLessThanOrEqual(2);
  await noHorizontalScroll(page);
  await verifyAccessibility(page, 'recadrage de la bannière d’accueil');

  // Zoom à 200 % : la valeur et les aperçus suivent.
  const preview = isDesktop()
    ? dialog.locator('bo-crop-preview img').first()
    : dialog.getByTestId('preview-large').locator('img');
  const before = await preview.getAttribute('style');
  await dialog.getByLabel(/Zoom/).fill('200');
  await expect(dialog.getByText(/Zoom( ·)? 200 %/)).toBeVisible();
  expect(await preview.getAttribute('style')).not.toBe(before);
  await dialog.getByRole('button', { name: 'Déplacer vers le haut' }).click();

  const saved = page.waitForResponse(
    (r) => r.url().includes('/api/admin/media/') && r.request().method() === 'PATCH',
  );
  await dialog.getByRole('button', { name: applyName() }).click();
  const response = await saved;
  expect(response.ok()).toBe(true);
  const media = response.request().postDataJSON();
  expect(media.crop.w).toBe(1080); // 1600 × 27/20 = 2160, puis / 2 au zoom 200 %
  expect(Math.abs(media.crop.h - (1080 * 20) / 27)).toBeLessThanOrEqual(1);
  await expect(dialog).toBeHidden();
  if (isDesktop()) {
    // US6-2 : la photo n'est pas encore en ligne.
    await expect(
      page.getByText('Cadrage prêt : publiez la page pour le mettre en ligne'),
    ).toBeVisible();
  }

  // Réouverture : le zoom est restitué.
  await page.getByRole('button', { name: 'Recadrer' }).click();
  await expect(page.getByRole('dialog').getByText(/Zoom( ·)? 200 %/)).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click();
});

test('US2 : recadrer au clavier seul (boutons de direction, Centrer, Réinitialiser)', async ({
  browser,
  request,
}) => {
  const page = await connect(browser, request);
  await page.goto('/admin/trial-media');
  const section = page.locator('[data-slot="ACTION"]');
  await section
    .locator('input[type=file]')
    .setInputFiles({ name: 'action.jpg', mimeType: 'image/jpeg', buffer: await photo(page) });
  await expect(section.getByLabel('Description de la photo (français)')).toBeVisible({
    timeout: 60_000,
  });

  await section.getByRole('button', { name: 'Recadrer' }).press('Enter');
  const dialog = page.getByRole('dialog', { name: /Recadrer (la|une) photo/ });
  await dialog.getByLabel(/Zoom/).focus();
  await page.keyboard.press('ArrowRight'); // curseur : 105 %
  await expect(dialog.getByText('Zoom · 105 %')).toBeVisible();
  await dialog.getByRole('button', { name: 'Déplacer à gauche' }).press('Enter');
  await dialog.getByRole('button', { name: 'Centrer' }).press('Enter');
  await expect(dialog.getByText('Zoom · 105 %')).toBeVisible();
  await dialog.getByRole('button', { name: 'Réinitialiser' }).press('Enter');
  await expect(dialog.getByText('Zoom · 100 %')).toBeVisible();

  const saved = page.waitForResponse(
    (r) => r.url().includes('/api/admin/media/') && r.request().method() === 'PATCH',
  );
  await dialog.getByRole('button', { name: 'Appliquer le recadrage' }).press('Enter');
  expect((await saved).ok()).toBe(true);
  await expect(dialog).toBeHidden();
});

test('US3 : une action mise en avant règle sa carte 12:7 et son grand format 16:9', async ({
  browser,
  request,
}) => {
  const page = await connect(browser, request);
  await page.goto('/admin/actions/new');
  if (test.info().project.name === 'desktop') {
    // Sur ordinateur, la mise en avant se règle dans la fiche (SPEC 006.3) : brouillon, fiche, puis « Modifier ».
    await page.locator('#action-title-fr').fill('Recadrage à la une');
    await page.locator('#action-date').fill('2026-07-04');
    await page.locator('#button-save').click();
    await expect(page).toHaveURL(/\/edit$/);
    await page.locator('#link-close').click();
  }
  // Interrupteur : case native masquée (sr-only), on clique sur son libellé.
  await page.getByText('Mettre en avant', { exact: true }).click();
  await expect(page.getByRole('switch', { name: /Mettre en avant/ })).toBeChecked();
  if (test.info().project.name === 'desktop') {
    await expect(page.getByText(/À la une de \d{4}-\d{4}/)).toBeVisible();
    await page.locator('#link-edit').click();
  }
  await page
    .locator('#action-photo-file')
    .setInputFiles({ name: 'action.jpg', mimeType: 'image/jpeg', buffer: await photo(page) });
  await expect(page.locator('#action-photo-alt-fr')).toBeVisible({ timeout: 60_000 });

  await page.getByRole('button', { name: 'Recadrer' }).click();
  const dialog = page.getByRole('dialog', { name: /Recadrer (la|une) photo/ });
  const tabs = dialog.getByRole('tab');
  await expect(tabs).toHaveText(['Carte · 12:7', 'Mise en avant · 16:9']);
  await tabs.nth(1).click();
  await dialog.getByLabel(/Zoom/).fill('150');
  await noHorizontalScroll(page);
  await verifyAccessibility(page, 'recadrage d’une action mise en avant');

  const saved = page.waitForResponse(
    (r) => r.url().includes('/api/admin/media/') && r.request().method() === 'PATCH',
  );
  await dialog.getByRole('button', { name: applyName() }).click();
  const body = (await saved).request().postDataJSON();
  expect(body.crop).toBeNull();
  expect(body.featuredCrop.w).toBe(1600); // 2400 / 1,5
  if (isDesktop()) {
    // US7-2 : action en brouillon.
    await expect(page.getByText('Cadrage prêt : enregistrez pour le garder')).toBeVisible();
  }
});
