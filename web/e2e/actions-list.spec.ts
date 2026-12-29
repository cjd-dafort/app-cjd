import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  openSidebarMenu,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 006.1 — liste des actions, en format mobile ET desktop : l'éditeur retrouve ses actions par année scolaire
 * (statut, « AR incomplet »), change d'année, ouvre une action ou en crée une. Les actions sont créées par l'API réelle
 * (une photo, une action publiée sans description arabe, deux brouillons) ; les comptes de test et leurs actions sont
 * supprimés en fin de série. Pile de développement requise (voir playwright.config.ts).
 */
test.afterAll(() => cleanAccounts());

const isDesktop = () => test.info().project.name === 'desktop';

async function api(page: Page, method: string, path: string, body?: unknown) {
  return page.evaluate(
    async ({ method, path, body }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await response.text();
      return { status: response.status, body: text ? JSON.parse(text) : null };
    },
    { method, path, body },
  );
}

/** Téléverse une photo d'action et lui donne sa description (nécessaire pour publier). */
async function uploadPhoto(page: Page, alt: string): Promise<string> {
  const media = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#3a6ea5';
    context.fillRect(0, 0, 1200, 800);
    const blob = await new Promise<Blob>((done) =>
      canvas.toBlob((b) => done(b!), 'image/jpeg', 0.9),
    );
    const data = new FormData();
    data.append('file', blob, 'action.jpg');
    data.append('slot', 'ACTION');
    const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
    const response = await fetch('/api/admin/media', {
      method: 'POST',
      headers: { 'X-XSRF-TOKEN': xsrf },
      body: data,
    });
    return { status: response.status, body: await response.json() };
  });
  expect(media.status).toBe(201);
  const described = await api(page, 'PATCH', `/api/admin/media/${media.body.id}`, {
    version: media.body.version,
    altFr: alt,
  });
  expect(described.status).toBe(200);
  return media.body.id as string;
}

interface Seed {
  year: number;
  published: string;
  draft: string;
  older: string;
  olderId: string;
  publishedId: string;
}

/**
 * Année en cours : une action publiée (description arabe vide → « AR incomplet ») et un brouillon ; année précédente :
 * un brouillon. Les titres portent un suffixe unique pour ne dépendre d'aucune autre donnée de la base.
 */
async function seed(page: Page): Promise<Seed> {
  const unique = randomUUID().slice(0, 6);
  const year = (await api(page, 'GET', '/api/admin/actions')).body.currentSchoolYear as number;
  const content = (title: string, schoolYear: number, extra: object = {}) => ({
    photoId: null,
    date: `${schoolYear}-10-15`,
    schoolYear,
    place: { fr: null, ar: null },
    title: { fr: title, ar: null },
    description: { fr: null, ar: null },
    shortNote: { fr: null, ar: null },
    featured: false,
    results: [],
    ...extra,
  });
  const published = `Soutien au bac ${unique}`;
  const photoId = await uploadPhoto(page, `Des bacheliers ${unique}`);
  const created = await api(
    page,
    'POST',
    '/api/admin/actions',
    content(published, year, {
      photoId,
      title: { fr: published, ar: `دعم ${unique}` },
      description: { fr: 'Organisé avec l’AJDD.', ar: null },
    }),
  );
  expect(created.status).toBe(201);
  const publication = await api(page, 'POST', `/api/admin/actions/${created.body.id}/publish`, {
    version: created.body.version,
  });
  expect(publication.status).toBe(200);

  const draft = `Cours de vacances ${unique}`;
  expect((await api(page, 'POST', '/api/admin/actions', content(draft, year))).status).toBe(201);
  const older = `Ancienne action ${unique}`;
  const olderCreated = await api(page, 'POST', '/api/admin/actions', content(older, year - 1));
  expect(olderCreated.status).toBe(201);
  return {
    year,
    published,
    draft,
    older,
    olderId: olderCreated.body.id,
    publishedId: created.body.id,
  };
}

/** Les liens « Actions » du menu (barre du bas au téléphone, menu latéral sur ordinateur), visibles ou non. */
const actionsLinks = (page: Page) => page.locator('nav a[href$="/actions"]');

/**
 * Ouvre la liste par le menu : un toucher sur l'onglet « Actions » de la barre du bas au téléphone ; sur ordinateur,
 * « Actions » est rangé dans le menu « Contenu du site » (SPEC 026), à ouvrir d'abord.
 */
async function openActions(page: Page): Promise<void> {
  await openSidebarMenu(page, 'Contenu du site'); // sans effet au téléphone
  await actionsLinks(page).filter({ visible: true }).first().click();
}

/** Sur ordinateur : tableau (SPEC 032) ; au téléphone : cartes. */
const rows = (page: Page) =>
  page.locator(isDesktop() ? '#list-panel tbody tr' : '#actions-panel li');
const row = (page: Page, title: string) => rows(page).filter({ hasText: title });
const yearTab = (page: Page, year: number) =>
  page.locator(isDesktop() ? `#list-tab-${year}` : `#actions-year-${year}`);
const openRow = (page: Page, title: string) =>
  row(page, title)
    .locator(isDesktop() ? 'th button' : 'a')
    .click();

async function prepare(page: Page, request: Parameters<typeof signIn>[1]): Promise<Seed> {
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/');
  return seed(page);
}

test('US1-1 à US1-3 : l’année en cours avec statuts et alerte AR, puis l’année précédente', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const data = await prepare(page, request);

  await page.goto('/admin/');
  await openActions(page);
  await expect(page).toHaveURL(/\/admin\/actions$/);

  // US1-1 : année en cours choisie, actions de l'année avec statut et « AR incomplet ».
  await expect(yearTab(page, data.year)).toHaveAttribute('aria-selected', 'true');
  const published = row(page, data.published);
  await expect(published).toContainText('Publié');
  await expect(published).toContainText(isDesktop() ? 'À compléter' : 'AR incomplet');
  await expect(published.locator('img')).toHaveCount(1); // la photo
  await expect(row(page, data.draft)).toContainText('Brouillon');
  await expect(row(page, data.older)).toHaveCount(0);

  // US1-2 : chaque année affiche son nombre d'actions (SC-003 : égal aux lignes réellement listées).
  for (const year of [data.year, data.year - 1]) {
    await yearTab(page, year).click();
    await expect(yearTab(page, year)).toHaveAttribute('aria-selected', 'true');
    const label = (await yearTab(page, year).innerText()).trim();
    const count = Number(/(\d+)$/.exec(label)![1]);
    await expect(rows(page)).toHaveCount(count);
  }

  // US1-3 : l'année précédente ne montre que ses actions.
  await expect(row(page, data.older)).toContainText('Brouillon');
  await expect(row(page, data.published)).toHaveCount(0);

  await expectNoHorizontalScroll(page, 'liste des actions');
  await verifyAccessibility(page, 'liste des actions');
});

test('US1-4 et US1-6 / SC-001 : ouvrir une action de l’année précédente en trois touchers, puis revenir', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const data = await prepare(page, request);
  await page.goto('/admin/');

  // SC-001 (téléphone) : trois touchers depuis le tableau de bord : onglet « Actions », année précédente, action.
  await openActions(page);
  await yearTab(page, data.year - 1).click();
  await openRow(page, data.older);
  if (isDesktop()) {
    // Sur ordinateur, la fiche s'ouvre à côté de la liste (SPEC 006.3).
    await expect(page.locator('#list-detail-title')).toHaveText(data.older);
  } else {
    // Au téléphone, l'éditeur remplace la liste.
    await expect(page).toHaveURL(new RegExp(`/admin/actions/${data.olderId}/edit$`));
    await expect(page.locator('#action-title-fr')).toHaveValue(data.older);
    await expect(page.locator('#actions-panel')).toBeHidden();
  }

  // US1-6 : au retour, la liste montre toujours l'année précédente.
  if (isDesktop()) {
    await page.getByRole('button', { name: 'Fermer le détail' }).click();
  } else {
    await page.goBack();
  }
  await expect(page).toHaveURL(/\/admin\/actions$/);
  await expect(yearTab(page, data.year - 1)).toHaveAttribute('aria-selected', 'true');
  await expect(row(page, data.older)).toBeVisible();
});

test('US1-5 : « Nouvelle » ouvre l’éditeur d’une action vide', async ({ page, request }) => {
  test.setTimeout(120_000);
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/actions');
  const button = page.locator('#button-new-action');
  await expect(button).toHaveText(isDesktop() ? 'Nouvelle action' : 'Nouvelle');
  const box = (await button.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await button.click();
  await expect(page).toHaveURL(/\/admin\/actions\/new$/);
  await expect(page.getByRole('heading', { name: 'Nouvelle action' })).toBeVisible();
  await expect(page.locator('#action-title-fr')).toHaveValue('');
});

test('R-02 : au téléphone, le titre et les années restent visibles quand la liste défile', async ({
  page,
  request,
}) => {
  test.skip(isDesktop(), 'en-tête collé : présentation mobile seulement');
  test.setTimeout(120_000);
  await prepare(page, request);
  await page.setViewportSize({ width: 390, height: 420 });
  await page.goto('/admin/actions');
  const header = page.locator('#actions-heading');
  await expect(header).toBeVisible();
  const sticky = await header.evaluate((h) => {
    let node: HTMLElement | null = h;
    while (node && getComputedStyle(node).position !== 'sticky') {
      node = node.parentElement;
    }
    return node ? getComputedStyle(node).top : null;
  });
  expect(sticky, 'un ancêtre du titre est collé en haut').toBe('0px');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(header).toBeInViewport();
  await expect(page.locator('[role="tablist"][aria-label="Année scolaire"]')).toBeInViewport();
});

test('WCAG 2.4.11 : au téléphone, une ligne qui reçoit le focus ne passe pas sous l’en-tête collé', async ({
  page,
  request,
}) => {
  test.skip(isDesktop(), 'en-tête collé : présentation mobile seulement');
  test.setTimeout(120_000);
  const data = await prepare(page, request);
  // Fenêtre basse, mais où la ligne (109 px) tient entre l'en-tête collé et la barre d'onglets : plus basse, aucune
  // position ne la montrerait en entier.
  await page.setViewportSize({ width: 390, height: 480 });
  await page.goto('/admin/actions');
  const first = row(page, data.published).locator('a');
  await expect(first).toBeVisible();
  // Bas de page, puis Maj+Tab depuis la dernière commande de la liste jusqu'au lien de la première ligne.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.locator('#actions-panel button').last().focus();
  for (let i = 0; i < 12 && !(await first.evaluate((a) => a === document.activeElement)); i++) {
    await page.keyboard.press('Shift+Tab');
  }
  await expect(first).toBeFocused();
  const headerBottom = await page
    .locator('header:has(#actions-heading)')
    .evaluate((h) => h.getBoundingClientRect().bottom);
  // L'anneau de focus (3 px, décalé de 2 px) déborde de 5 px au-dessus du lien : il doit rester sous l'en-tête.
  const focusTop = await first.evaluate((a) => a.getBoundingClientRect().top - 5);
  expect(focusTop, 'l’anneau de focus commence sous l’en-tête').toBeGreaterThanOrEqual(
    headerBottom - 1, // arrondi des sous-pixels
  );
});

test('006.1 : sur ordinateur, tableau par année, filtres et fiche à droite', async ({
  page,
  request,
}) => {
  test.skip(!isDesktop(), 'vue PC (BO-PC-Actions)');
  test.setTimeout(120_000);
  const data = await prepare(page, request);
  await page.goto('/admin/actions');

  await expect(yearTab(page, data.year)).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: /Toutes/ })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill(data.published);
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole('button', { name: 'Effacer' }).click();
  await page.getByRole('combobox', { name: 'Statut' }).selectOption('DRAFT');
  await expect(row(page, data.published)).toHaveCount(0);
  await expect(row(page, data.draft)).toHaveCount(1);
  await page.getByRole('combobox', { name: 'Statut' }).selectOption('');

  // Clic : la fiche s'ouvre à droite, la liste reste visible.
  await openRow(page, data.published);
  await expect(page.locator('#list-detail-title')).toHaveText(data.published);
  await expect(page.locator('#link-edit')).toBeVisible();
  await expectNoHorizontalScroll(page, 'liste des actions, fiche ouverte');
  await verifyAccessibility(page, 'liste des actions, fiche ouverte');
  await page.setViewportSize({ width: 1024, height: 768 });
  await expectNoHorizontalScroll(page, 'liste des actions @ 1024 px');
  await page.setViewportSize({ width: 1440, height: 900 });

  // « Nouvelle action » : éditeur vide sur toute la largeur (SPEC 006.3).
  await page.locator('#button-new-action').click();
  await expect(page).toHaveURL(/\/admin\/actions\/new$/);
  await expect(page.locator('#list-panel')).toHaveCount(0);
  await expect(page.locator('#action-title-fr')).toHaveValue('');
});

test('rôle : un trésorier n’a pas d’onglet « Actions », la page le renvoie à l’accueil et l’API le refuse (403) ; sans session, 401', async ({
  page,
  request,
  browser,
}) => {
  test.setTimeout(120_000);
  await signIn(page, request, 'TREASURER');
  await page.goto('/admin/');
  await expect(actionsLinks(page)).toHaveCount(0);
  await page.goto('/admin/actions');
  await expect(page).toHaveURL(/\/admin\/$/);
  await expect(page.locator('#actions-heading')).toHaveCount(0);
  expect((await api(page, 'GET', '/api/admin/actions')).status).toBe(403);
  expect(await anonymousStatus(browser, page)).toBe(401);
});

async function anonymousStatus(browser: Browser, page: Page): Promise<number> {
  const context = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    return (await context.request.get('/api/admin/actions')).status();
  } finally {
    await context.close();
  }
}
