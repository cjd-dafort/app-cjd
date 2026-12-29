import { APIRequestContext, Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  addressUnique,
  createAccount,
  lastEmail,
  instantHero,
  ipFake,
  cleanAccounts,
  resetHero,
  restoreHero,
  verifyAccessibility,
  fillHeroAlt,
} from './support';

/**
 * US1 (spec 004) — Modifier l'accroche de la page d'accueil : enregistrer (le site ne change pas), prévisualiser sur la
 * vraie page, publier (le site change dans la minute). Le parcours passe par le backoffice (`/admin/page-accueil`) et
 * le site public (SSR, `E2E_SITE_URL`, défaut http://localhost:4200). L'API doit tourner avec
 * `CJD_COOKIE_SECURE=false` ; le site et le backoffice doivent joindre la même API (proxy).
 */
const SITE = process.env['E2E_SITE_URL'] ?? 'http://localhost:4200';
const PLACEHOLDER = '[À CONFIRMER]';

let instant: string;

test.beforeAll(() => {
  instant = instantHero();
});

// Chaque parcours part d'une accroche vide et jamais publiée, quel que soit l'ordre des tests.
test.beforeEach(() => {
  resetHero();
});

test.afterAll(() => {
  restoreHero(instant);
  cleanAccounts();
});

async function connectAdmin(browser: Browser, request: APIRequestContext): Promise<Page> {
  const address = addressUnique();
  createAccount(address, 'ADMIN', 'Administrateur de test');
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

/** Photo de test fabriquée par le navigateur (1200 × 800, dégradé) : assez grande pour être recadrée en 16:9. */
async function photoDeTest(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const context = canvas.getContext('2d')!;
    const gradient = context.createLinearGradient(0, 0, 1200, 800);
    gradient.addColorStop(0, '#3a6ea5');
    gradient.addColorStop(1, '#f5b400');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1200, 800);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

/** Le bloc de l'accroche seul : la page assemblée contient d'autres photos (actions, équipe, partenaires). */
function blocAccroche(html: string): string {
  const start = html.indexOf('<cjd-hero');
  const end = html.indexOf('</cjd-hero>');
  return start >= 0 && end > start ? html.slice(start, end) : html;
}

async function htmlDuSite(request: APIRequestContext, path: string): Promise<string> {
  return (await request.get(`${SITE}${path}`)).text();
}

test('un administrateur enregistre, prévisualise puis publie l’accroche', async ({
  browser,
  request,
}) => {
  const unique = randomUUID().slice(0, 8);
  const title = `Titre ${unique} pour réussir`;
  const page = await connectAdmin(browser, request);
  let interactions = 0;
  const enter = async (id: string, value: string) => {
    interactions++;
    await page.locator(`#${id}`).fill(value);
  };
  const click = async (id: string) => {
    interactions++;
    await page.locator(`#${id}`).click();
  };

  // Rien n'est publié : l'accroche du site affiche des repères (et le cache de l'API se vide au plus tard en 30 s).
  // Le bloc de l'accroche seul : d'autres sections de la page peuvent contenir des repères alors que l'accroche
  // publiée auparavant (données de démonstration) est encore servie.
  await expect
    .poll(async () => blocAccroche(await htmlDuSite(request, '/fr')).includes(PLACEHOLDER), {
      timeout: 70_000,
      intervals: [2_000],
    })
    .toBe(true);

  await page.goto('/admin/home-page');
  await expect(page.getByRole('heading', { name: 'Page d’accueil' })).toBeVisible();
  await verifyAccessibility(page, 'page d’accueil du backoffice, avant saisie');

  // Modifier le titre, l'introduction et les deux libellés, puis enregistrer : le site ne change pas.
  await enter('field-title-fr', title);
  await enter('field-highlightedWord-fr', 'réussir');
  await enter('field-intro-fr', `Introduction ${unique}.`);
  await enter('field-button1-fr', 'Faire un don');
  await enter('field-button2-fr', 'Devenir bénévole');

  // US3 : la photo (16:9 depuis la SPEC 003.1) se choisit avec le sélecteur de la SPEC 003 ;
  // descriptions FR et AR obligatoires pour publier.
  interactions++;
  await page
    .locator('#hero-photo-file')
    .setInputFiles({ name: 'hero.jpg', mimeType: 'image/jpeg', buffer: await photoDeTest(page) });
  interactions += 2;
  await fillHeroAlt(page, 'fr', `Les membres du club ${unique}`);
  await fillHeroAlt(page, 'ar', 'أعضاء النادي مع التلاميذ');
  await verifyAccessibility(page, 'page d’accueil du backoffice, photo choisie');
  await click('button-save');
  await expect(page.getByText('Brouillon enregistré')).toBeVisible();
  expect(await htmlDuSite(request, '/fr')).not.toContain(unique);
  expect(blocAccroche(await htmlDuSite(request, '/fr'))).not.toContain('<picture'); // la photo n'est pas en ligne non plus

  // Aperçu : la vraie page, avec le bandeau, jamais en cache ni indexée ; sans le jeton, la version publiée.
  const [preview] = await Promise.all([
    page.context().waitForEvent('page'),
    page.locator('#button-preview').click(),
  ]);
  await preview.waitForURL(/\/fr\?preview=/, { timeout: 30_000 });
  await expect(preview.locator('#banner-preview')).toContainText('Aperçu — non publié');
  // SPEC 004.1 : bandeau fixe au défilement, « Retour » partout, « Publier » sur ordinateur seulement.
  await preview.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(preview.locator('#banner-preview')).toBeInViewport();
  await expect(preview.locator('#button-preview-back')).toBeVisible();
  const desktop = (preview.viewportSize()?.width ?? 0) >= 1024;
  await expect(preview.locator('#button-preview-publish')).toBeVisible({ visible: desktop });
  await preview.evaluate(() => window.scrollTo(0, 0));
  // Changement de langue : l'aperçu est conservé (bandeau, jeton), en arabe et en RTL.
  // Le jeton est ajouté au lien par le navigateur : cliquer avant mènerait à la page publiée.
  const arabic = preview.locator('a[hreflang=ar]').first();
  await expect(arabic).toHaveAttribute('href', /\?preview=/);
  await arabic.click();
  await preview.waitForURL(/\/ar\?preview=/);
  await expect(preview.locator('#banner-preview')).toContainText('معاينة — غير منشورة');
  await expect(preview.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(preview.locator('#button-preview-back')).toHaveText('رجوع');
  // Bandeau arabe à 360 px : lisible (rien de coupé) et sans défilement horizontal de la page.
  await preview.setViewportSize({ width: 360, height: 800 });
  const banner = await preview.locator('#banner-preview').evaluate((el) => ({
    clipped: el.scrollWidth > el.clientWidth,
    page: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  }));
  expect(banner).toEqual({ clipped: false, page: false });
  await preview.goBack();
  await preview.waitForURL(/\/fr\?preview=/);
  await expect(preview.locator('h1')).toHaveText(title);
  // US2 : le mot mis en valeur est en or (#F5B400) dans le titre, le reste du titre garde sa couleur.
  await expect(preview.locator('#hero-highlighted-word')).toHaveText('réussir');
  await expect(preview.locator('#hero-highlighted-word')).toHaveCSS('color', 'rgb(245, 180, 0)');
  await expect(preview.locator('h1')).toHaveCSS('color', 'rgb(255, 255, 255)');
  const photoPreview = preview.locator('[data-testid=photo-hero] img');
  await expect(photoPreview).toHaveAttribute('alt', `Les membres du club ${unique}`);
  await expect
    .poll(() => photoPreview.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await verifyAccessibility(preview, 'accroche du site en aperçu, contrastes compris');
  const link = preview.url();
  const responsePreview = await request.get(link);
  expect(responsePreview.headers()['cache-control']).toContain('no-store');
  expect(responsePreview.headers()['x-robots-tag']).toContain('noindex');
  const withoutToken = await htmlDuSite(request, '/fr');
  expect(withoutToken).not.toContain(unique);
  expect(withoutToken).not.toContain('banner-preview');
  await preview.close();

  // Publier : le site affiche la nouvelle accroche dans la minute.
  await click('button-publish');
  // US4-5 : l'arabe n'est pas complet (seuls la photo et ses descriptions le sont) ; la confirmation liste les champs
  // arabes vides, on publie quand même.
  const confirmation = page.locator('#confirmation-arabic');
  await expect(confirmation).toBeVisible();
  await expect(
    confirmation.getByRole('heading', { name: 'Version arabe incomplète' }),
  ).toBeVisible();
  await expect(confirmation.locator('li')).toContainText([
    'Titre',
    'Mot mis en valeur',
    'Texte d’introduction',
    'Bouton principal',
    'Bouton secondaire',
  ]);
  await verifyAccessibility(page, 'confirmation de publication avec un arabe incomplet');
  await click('button-publish-when-same');
  await expect(page.getByText('Page d’accueil publiée en français et en arabe')).toBeVisible();
  await expect(page.locator('#badge-status')).toHaveText('Publié');
  await expect
    .poll(async () => (await htmlDuSite(request, '/fr')).includes(unique), {
      timeout: 70_000,
      intervals: [2_000],
    })
    .toBe(true);
  const published = await htmlDuSite(request, '/fr');
  expect(published).toContain('Faire un don');
  expect(published).toContain('href="/fr#donation"');
  expect(published).toContain('id="hero-highlighted-word"');
  expect(blocAccroche(published)).toContain('<picture');
  expect(published).toContain(`alt="Les membres du club ${unique}"`);
  expect(await htmlDuSite(request, '/ar')).toContain('alt="أعضاء النادي مع التلاميذ"'); // la description arabe, pas la française
  expect(published).not.toContain('banner-preview');

  // SC-001 : modifier et publier en peu de gestes (5 saisies, la photo et ses 2 descriptions, Enregistrer, Publier,
  // « Publier quand même »).
  expect(interactions).toBeLessThanOrEqual(14);
});

test('un mot absent du titre est refusé avec un message clair et rien n’est publié', async ({
  browser,
  request,
}) => {
  const page = await connectAdmin(browser, request);
  const unique = randomUUID().slice(0, 8);
  await page.goto('/admin/home-page');
  await expect(page.locator('#field-title-fr')).toBeVisible();

  await page.locator('#field-title-fr').fill(`Titre ${unique}`);
  await page.locator('#field-highlightedWord-fr').fill('absent');
  await page.locator('#button-save').click();

  // US2-2 : le message apparaît à côté du champ, qui reçoit le focus ; rien n'est enregistré ni publié.
  await expect(page.locator('#field-highlightedWord-fr-error')).toHaveText(
    'Doit apparaître tel quel dans le titre',
  );
  await expect(page.locator('#field-highlightedWord-fr')).toBeFocused();
  await expect(page.locator('#field-title-fr')).toHaveValue(`Titre ${unique}`); // la saisie n'est pas perdue
  await verifyAccessibility(page, 'page d’accueil du backoffice, avec une erreur de champ');
  // Sur ordinateur, « Publier » est grisé avec sa raison ; au téléphone, l'API refuse (SPEC 032).
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    await expect(page.locator('#button-publish')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#hero-blocked')).toHaveText('Le mot en or manque dans le titre');
  } else {
    await page.locator('#button-publish').click();
  }
  await expect(page.locator('#field-highlightedWord-fr-error')).toBeVisible();
  expect(await htmlDuSite(request, '/fr')).not.toContain(unique);
});

test('la publication est refusée tant qu’aucune photo n’est choisie', async ({
  browser,
  request,
}) => {
  const page = await connectAdmin(browser, request);
  const unique = randomUUID().slice(0, 8);
  await page.goto('/admin/home-page');
  await page.locator('#field-title-fr').fill(`Titre ${unique}`);
  await page.locator('#field-intro-fr').fill('Introduction');
  await page.locator('#field-button1-fr').fill('Faire un don');
  await page.locator('#field-button2-fr').fill('Devenir bénévole');

  await page.locator('#button-publish').click();

  // US3-2 / FR-017 : l'erreur s'affiche sous le bloc photo ; la version de travail est quand même enregistrée.
  await expect(page.locator('#error-photoId')).toHaveText('Choisissez une photo pour publier');
  await expect(
    page.getByText(
      'La publication est refusée : complétez les champs indiqués. Votre saisie est enregistrée.',
    ),
  ).toBeVisible();
  expect(await htmlDuSite(request, '/fr')).not.toContain(unique);
});
