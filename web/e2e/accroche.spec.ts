import { APIRequestContext, Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  adresseUnique,
  creerCompte,
  dernierEmail,
  instantaneAccroche,
  ipFictive,
  nettoyerComptes,
  reinitialiserAccroche,
  restaurerAccroche,
  verifierAccessibilite,
} from './support';

/**
 * US1 (spec 004) — Modifier l'accroche de la page d'accueil : enregistrer (le site ne change pas), prévisualiser sur la
 * vraie page, publier (le site change dans la minute). Le parcours passe par le backoffice (`/admin/page-accueil`) et
 * le site public (SSR, `E2E_SITE_URL`, défaut http://localhost:4200). L'API doit tourner avec
 * `CJD_COOKIE_SECURE=false` ; le site et le backoffice doivent joindre la même API (proxy).
 */
const SITE = process.env['E2E_SITE_URL'] ?? 'http://localhost:4200';
const REPERE = '[À CONFIRMER]';

let instantane: string;

test.beforeAll(() => {
  instantane = instantaneAccroche();
});

// Chaque parcours part d'une accroche vide et jamais publiée, quel que soit l'ordre des tests.
test.beforeEach(() => {
  reinitialiserAccroche();
});

test.afterAll(() => {
  restaurerAccroche(instantane);
  nettoyerComptes();
});

async function connecterAdministrateur(browser: Browser, request: APIRequestContext): Promise<Page> {
  const adresse = adresseUnique();
  creerCompte(adresse, 'ADMIN', 'Administrateur de test');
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

/** Photo de test fabriquée par le navigateur (1200 × 800, dégradé) : assez grande pour être recadrée en 3:2. */
async function photoDeTest(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canevas = document.createElement('canvas');
    canevas.width = 1200;
    canevas.height = 800;
    const contexte = canevas.getContext('2d')!;
    const degrade = contexte.createLinearGradient(0, 0, 1200, 800);
    degrade.addColorStop(0, '#3a6ea5');
    degrade.addColorStop(1, '#f5b400');
    contexte.fillStyle = degrade;
    contexte.fillRect(0, 0, 1200, 800);
    return canevas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

async function htmlDuSite(request: APIRequestContext, chemin: string): Promise<string> {
  return (await request.get(`${SITE}${chemin}`)).text();
}

test('un administrateur enregistre, prévisualise puis publie l’accroche', async ({ browser, request }) => {
  const unique = randomUUID().slice(0, 8);
  const titre = `Titre ${unique} pour réussir`;
  const page = await connecterAdministrateur(browser, request);
  let interactions = 0;
  const saisir = async (id: string, valeur: string) => {
    interactions++;
    await page.locator(`#${id}`).fill(valeur);
  };
  const cliquer = async (id: string) => {
    interactions++;
    await page.locator(`#${id}`).click();
  };

  // Rien n'est publié : le site affiche des repères (et le cache de l'API se vide au plus tard en 30 s).
  await expect
    .poll(async () => (await htmlDuSite(request, '/fr')).includes(REPERE), { timeout: 70_000, intervals: [2_000] })
    .toBe(true);

  await page.goto('/admin/page-accueil');
  await expect(page.getByRole('heading', { name: 'Page d’accueil' })).toBeVisible();
  await verifierAccessibilite(page, 'page d’accueil du backoffice, avant saisie');

  // Modifier le titre, l'introduction et les deux libellés, puis enregistrer : le site ne change pas.
  await saisir('champ-titre-fr', titre);
  await saisir('champ-motValeur-fr', 'réussir');
  await saisir('champ-intro-fr', `Introduction ${unique}.`);
  await saisir('champ-bouton1-fr', 'Faire un don');
  await saisir('champ-bouton2-fr', 'Devenir bénévole');

  // US3 : la photo (3:2) se choisit avec le sélecteur de la SPEC 003, descriptions FR et AR obligatoires pour publier.
  interactions++;
  await page
    .locator('#accroche-photo-fichier')
    .setInputFiles({ name: 'accroche.jpg', mimeType: 'image/jpeg', buffer: await photoDeTest(page) });
  await expect(page.locator('#accroche-photo-alt-fr')).toBeVisible({ timeout: 60_000 });
  await saisir('accroche-photo-alt-fr', `Les membres du club ${unique}`);
  await page.locator('#accroche-photo-alt-fr').blur(); // la description est enregistrée à la sortie du champ
  await saisir('accroche-photo-alt-ar', 'أعضاء النادي مع التلاميذ');
  await page.locator('#accroche-photo-alt-ar').blur();
  await verifierAccessibilite(page, 'page d’accueil du backoffice, photo choisie');
  await cliquer('bouton-enregistrer');
  await expect(page.getByText('Version de travail enregistrée. Le site n’a pas changé.')).toBeVisible();
  expect(await htmlDuSite(request, '/fr')).not.toContain(unique);
  expect(await htmlDuSite(request, '/fr')).not.toContain('<picture'); // la photo n'est pas en ligne non plus

  // Aperçu : la vraie page, avec le bandeau, jamais en cache ni indexée ; sans le jeton, la version publiée.
  const [apercu] = await Promise.all([page.context().waitForEvent('page'), page.locator('#bouton-apercu').click()]);
  await apercu.waitForURL(/\/fr\?apercu=/, { timeout: 30_000 });
  await expect(apercu.locator('#bandeau-apercu')).toHaveText('Aperçu — non publié');
  await expect(apercu.locator('h1')).toHaveText(titre);
  // US2 : le mot mis en valeur est en or (#F5B400) dans le titre, le reste du titre garde sa couleur.
  await expect(apercu.locator('#accroche-mot-valeur')).toHaveText('réussir');
  await expect(apercu.locator('#accroche-mot-valeur')).toHaveCSS('color', 'rgb(245, 180, 0)');
  await expect(apercu.locator('h1')).toHaveCSS('color', 'rgb(255, 255, 255)');
  const photoApercu = apercu.locator('[data-testid=photo-accroche] img');
  await expect(photoApercu).toHaveAttribute('alt', `Les membres du club ${unique}`);
  await expect.poll(() => photoApercu.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await verifierAccessibilite(apercu, 'accroche du site en aperçu, contrastes compris');
  const lien = apercu.url();
  const reponseApercu = await request.get(lien);
  expect(reponseApercu.headers()['cache-control']).toContain('no-store');
  expect(reponseApercu.headers()['x-robots-tag']).toContain('noindex');
  const sansJeton = await htmlDuSite(request, '/fr');
  expect(sansJeton).not.toContain(unique);
  expect(sansJeton).not.toContain('bandeau-apercu');
  await apercu.close();

  // Publier : le site affiche la nouvelle accroche dans la minute.
  await cliquer('bouton-publier');
  // US4-5 : l'arabe n'est pas complet (seuls la photo et ses descriptions le sont) ; la confirmation liste les champs
  // arabes vides, on publie quand même.
  const confirmation = page.locator('#confirmation-arabe');
  await expect(confirmation).toBeVisible();
  await expect(confirmation.getByRole('heading', { name: 'Version arabe incomplète' })).toBeVisible();
  await expect(confirmation.locator('li')).toContainText(['Titre', 'Mot mis en valeur', 'Texte d’introduction', 'Bouton principal', 'Bouton secondaire']);
  await verifierAccessibilite(page, 'confirmation de publication avec un arabe incomplet');
  await cliquer('bouton-publier-quand-meme');
  await expect(page.getByText('Accroche publiée. Le site l’affiche dans la minute.')).toBeVisible();
  await expect(page.locator('#pastille-statut')).toHaveText('Publié');
  await expect
    .poll(async () => (await htmlDuSite(request, '/fr')).includes(unique), { timeout: 70_000, intervals: [2_000] })
    .toBe(true);
  const publie = await htmlDuSite(request, '/fr');
  expect(publie).toContain('Faire un don');
  expect(publie).toContain('href="#don"');
  expect(publie).toContain('id="accroche-mot-valeur"');
  expect(publie).toContain('<picture');
  expect(publie).toContain(`alt="Les membres du club ${unique}"`);
  expect(await htmlDuSite(request, '/ar')).toContain('alt="أعضاء النادي مع التلاميذ"'); // la description arabe, pas la française
  expect(publie).not.toContain('bandeau-apercu');

  // SC-001 : modifier et publier en peu de gestes (5 saisies, la photo et ses 2 descriptions, Enregistrer, Publier,
  // « Publier quand même »).
  expect(interactions).toBeLessThanOrEqual(14);
});

test('un mot absent du titre est refusé avec un message clair et rien n’est publié', async ({ browser, request }) => {
  const page = await connecterAdministrateur(browser, request);
  const unique = randomUUID().slice(0, 8);
  await page.goto('/admin/page-accueil');
  await expect(page.locator('#champ-titre-fr')).toBeVisible();

  await page.locator('#champ-titre-fr').fill(`Titre ${unique}`);
  await page.locator('#champ-motValeur-fr').fill('absent');
  await page.locator('#bouton-enregistrer').click();

  // US2-2 : le message apparaît à côté du champ, qui reçoit le focus ; rien n'est enregistré ni publié.
  await expect(page.locator('#champ-motValeur-fr-erreur')).toHaveText('Doit apparaître tel quel dans le titre');
  await expect(page.locator('#champ-motValeur-fr')).toBeFocused();
  await expect(page.locator('#champ-titre-fr')).toHaveValue(`Titre ${unique}`); // la saisie n'est pas perdue
  await verifierAccessibilite(page, 'page d’accueil du backoffice, avec une erreur de champ');
  await page.locator('#bouton-publier').click();
  await expect(page.locator('#champ-motValeur-fr-erreur')).toBeVisible();
  expect(await htmlDuSite(request, '/fr')).not.toContain(unique);
});

test('la publication est refusée tant qu’aucune photo n’est choisie', async ({ browser, request }) => {
  const page = await connecterAdministrateur(browser, request);
  const unique = randomUUID().slice(0, 8);
  await page.goto('/admin/page-accueil');
  await page.locator('#champ-titre-fr').fill(`Titre ${unique}`);
  await page.locator('#champ-intro-fr').fill('Introduction');
  await page.locator('#champ-bouton1-fr').fill('Faire un don');
  await page.locator('#champ-bouton2-fr').fill('Devenir bénévole');

  await page.locator('#bouton-publier').click();

  // US3-2 / FR-017 : l'erreur s'affiche sous le bloc photo ; la version de travail est quand même enregistrée.
  await expect(page.locator('#erreur-photoId')).toHaveText('Choisissez une photo pour publier');
  await expect(
    page.getByText('La publication est refusée : complétez les champs indiqués. Votre saisie est enregistrée.'),
  ).toBeVisible();
  expect(await htmlDuSite(request, '/fr')).not.toContain(unique);
});
