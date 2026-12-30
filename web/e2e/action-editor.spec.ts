import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  cleanAccounts,
  expectNoHorizontalScroll,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 006.3 — éditeur d'action avec aperçu en direct, chiffres de la carte et mise à la une, en format mobile ET
 * desktop. Pile de développement requise (voir playwright.config.ts). Les actions créées sont supprimées avec les
 * comptes de test.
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

/** Photo unie de 1200 × 800, fabriquée par le navigateur. */
async function photo(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#3a6ea5';
    context.fillRect(0, 0, 1200, 800);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

async function addPhoto(page: Page, alt: string): Promise<void> {
  await page
    .locator('#action-photo-file')
    .setInputFiles({ name: 'action.jpg', mimeType: 'image/jpeg', buffer: await photo(page) });
  await expect(page.locator('#action-photo-alt-fr')).toBeVisible({ timeout: 60_000 });
  await page.locator('#action-photo-alt-fr').fill(alt);
  await page.locator('#action-photo-alt-fr').blur();
}

/** Ordinateur : choisit le statut « Publié », qui fait apparaître le bouton « Publier ». */
async function targetPublished(page: Page): Promise<void> {
  if (isDesktop()) {
    await page.locator('#action-target-PUBLISHED').click();
  }
}

/** La page elle-même ne défile pas (FR-011) ; les colonnes défilent à l'intérieur. */
async function expectNoPageScroll(page: Page, label: string): Promise<void> {
  const extra = await page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
  );
  expect(extra, label).toBeLessThanOrEqual(0);
}

const site = async (request: APIRequestContext, path: string) =>
  (await request.get(`${SITE_URL}${path}`)).text();

test('US1 et US2 : écrire une action, la voir dans l’aperçu, la publier sans arabe, avec mention et chiffres', async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  const unique = randomUUID().slice(0, 6);
  const title = `Après mon bac ${unique}`;
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/actions/new');
  await targetPublished(page);

  // US1-4 : la raison qui bloque la publication est écrite près du bouton et suit la saisie.
  const reason = page.locator('#button-reason');
  const publish = page.locator('#button-publish');
  await expect(reason).toHaveText('Titre manquant');
  await expect(publish).toHaveAttribute('aria-disabled', 'true');
  await page.locator('#action-title-fr').fill(title);
  await page.locator('#action-date').fill('2026-07-04');
  await expect(reason).toHaveText('Description manquante');
  await page.locator('#action-place-fr').fill('Dafort');
  await page.locator('#action-description-fr').fill('Une journée pour choisir sa voie.');
  await expect(reason).toHaveText('Photo manquante');

  // US1-2 et US2 : la carte suit la saisie, dans la langue de l'onglet.
  const preview = page.locator('#action-preview');
  await expect(preview).toContainText(title);
  await expect(preview).toContainText('Dafort · 4 juillet 2026');
  await page.locator('#action-shortNote-fr').fill('Avec l’AJDD');
  if (!isDesktop()) {
    await page.locator('#action-add-result').click();
  }
  await page.locator('#action-results-0-value').fill('11 / 34');
  await page.locator('#action-results-0-label-fr').fill('admis');
  await expect(preview).toContainText('Avec l’AJDD');
  await expect(preview.locator('[data-figure]')).toHaveText('11 / 34');
  await page.locator('#action-tab-ar').click();
  await expect(preview).toContainText('[العنوان]');
  await page.locator('#action-title-ar').fill(`بعد الباكالوريا ${unique}`);
  await expect(preview).toContainText(`بعد الباكالوريا ${unique}`);
  await verifyAccessibility(page, 'éditeur d’action, onglet arabe');
  await page.locator('#action-tab-fr').click();

  await addPhoto(page, `Des bacheliers ${unique}`);
  await expect(preview.locator('img')).toBeVisible();

  // US1-5 : l'arabe incomplet est annoncé et ne bloque pas.
  await expect(page.locator('#action-arabic')).toContainText('elle ne sera pas publiée');
  await expect(reason).toHaveText('Seul le français sera publié');
  await verifyAccessibility(page, 'éditeur d’action');
  await expectNoHorizontalScroll(page, 'éditeur d’action');
  if (isDesktop()) {
    for (const [width, height] of [
      [1180, 760],
      [1440, 900],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      await expectNoPageScroll(page, `éditeur à ${width} × ${height}`);
      await expect(publish).toBeInViewport();
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }

  await publish.click();
  await expect(page.locator('#badge-status')).toHaveText('Publié');
  await expect(page).toHaveURL(/\/admin\/actions\/[0-9a-f-]{36}\/edit$/);
  await expect(reason).toHaveText('Aucune modification');
  if (isDesktop()) {
    await expect(publish).toHaveText('Publier les modifications');
  }

  await expect.poll(() => site(request, '/fr'), { timeout: 70_000 }).toContain(title);
  const html = await site(request, '/fr');
  expect(html).toContain('Avec l’AJDD');
  expect(html).toContain('11 / 34');
  expect(await site(request, '/ar')).not.toContain(unique);
});

test('FR-008 : quitter avec une saisie demande confirmation (lien, menu, retour) ; une action vide se ferme sans rien créer', async ({
  page,
  request,
}) => {
  const title = `Saisie en cours ${randomUUID().slice(0, 6)}`;
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/actions');
  await page.locator('#button-new-action').click();
  const back = isDesktop()
    ? page.locator('#link-close')
    : page.getByRole('link', { name: 'Retour aux actions' });
  await back.click();
  await expect(page).toHaveURL(/\/admin\/actions$/);

  await page.locator('#button-new-action').click();
  await page.locator('#action-title-fr').fill(title);
  const dialog = page.locator('#leave');
  await back.click();
  await expect(dialog).toBeVisible();
  await verifyAccessibility(page, 'quitter sans enregistrer');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('#action-title-fr')).toHaveValue(title);

  await page.goBack();
  await expect(dialog).toBeVisible();
  await page.locator('#leave-stay').click();
  await expect(page).toHaveURL(/\/admin\/actions\/new$/);
  await expect(page.locator('#action-title-fr')).toHaveValue(title);

  await back.click();
  await page.locator('#leave-discard').click();
  await expect(page).toHaveURL(/\/admin\/actions$/);
  await expect(page.getByText(title)).toHaveCount(0);
});

/** Publie le titre et la description arabes d'une action déjà en ligne. */
async function translate(page: Page, id: string, title: string): Promise<void> {
  const { version, working } = (await api(page, 'GET', `/api/admin/actions/${id}`)).body;
  const saved = await api(page, 'PUT', `/api/admin/actions/${id}`, {
    ...working,
    title: { fr: working.title.fr, ar: title },
    description: {
      fr: 'Une phrase assez longue. '.repeat(11),
      ar: 'نص تجريبي طويل نسبيا. '.repeat(11),
    },
    version,
  });
  expect(saved.status).toBe(200);
  const published = await api(page, 'POST', `/api/admin/actions/${id}/publish`, {
    version: saved.body.version,
  });
  expect(published.status).toBe(200);
}

async function expectFeaturedLayout(page: Page, lang: 'fr' | 'ar'): Promise<void> {
  const card = page.locator('#actions article[data-featured]');
  await expect(async () => {
    await page.goto(`${SITE_URL}/${lang}`);
    await expect(card).toContainText(lang === 'fr' ? 'Une phrase assez longue' : 'الثانية', {
      timeout: 2_000,
    });
  }).toPass({ timeout: 70_000 });
  await expect(page.locator('#actions article').first()).toHaveAttribute('data-featured', '');
  // Ordinateur le plus étroit : un texte long ne doit jamais passer sous la photo.
  const viewport = page.viewportSize()!;
  if (isDesktop()) {
    await page.setViewportSize({ width: 1024, height: viewport.height });
  }
  await card.scrollIntoViewIfNeeded();
  const photo = (await card.locator('img').boundingBox())!;
  const title = (await card.locator('h3').boundingBox())!;
  if (isDesktop()) {
    const beside =
      lang === 'fr' ? title.x >= photo.x + photo.width : title.x + title.width <= photo.x;
    expect(beside, `texte à côté de la photo (${lang})`).toBe(true);
    await page.setViewportSize(viewport);
  } else {
    expect(photo.width / photo.height, 'photo 16:9').toBeCloseTo(16 / 9, 1);
    expect(title.y, 'texte sous la photo').toBeGreaterThanOrEqual(photo.y + photo.height);
  }
  await expectNoHorizontalScroll(page, `section des actions (${lang})`);
}

test('US3 : mettre une action à la une remplace la précédente, sur la fiche et sur le site', async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  const unique = randomUUID().slice(0, 6);
  await signIn(page, request, 'EDITOR');
  // Une année sans autre action à la une ne peut pas être garantie : l'ancienne une est remise à la fin.
  await page.goto('/admin/actions/new');
  await page.locator('#action-title-fr').fill(`Modèle ${unique}`);
  await page.locator('#action-date').fill('2026-07-04');
  await addPhoto(page, `Des élèves ${unique}`);
  await page.locator('#button-save').click();
  await expect(page).toHaveURL(/\/edit$/);
  const list = (await api(page, 'GET', '/api/admin/actions')).body;
  const model = list.actions.find((a: { title: string }) => a.title === `Modèle ${unique}`);
  const { photoId } = (await api(page, 'GET', `/api/admin/actions/${model.id}`)).body.working;
  const year = list.currentSchoolYear as number;
  const before = list.actions.find(
    (a: { schoolYear: number; featured: boolean; status: string }) =>
      a.schoolYear === year && a.featured && a.status !== 'DRAFT',
  );

  const publish = async (title: string) => {
    const created = await api(page, 'POST', '/api/admin/actions', {
      photoId,
      date: `${year}-10-15`,
      schoolYear: year,
      place: { fr: 'Dafort', ar: null },
      title: { fr: title, ar: null },
      description: { fr: 'Texte de test.', ar: null },
      shortNote: { fr: null, ar: null },
      featured: false,
      results: [],
    });
    expect(created.status).toBe(201);
    const { id, version } = created.body;
    const published = await api(page, 'POST', `/api/admin/actions/${id}/publish`, { version });
    expect(published.status).toBe(200);
    return published.body.action as { id: string; version: number };
  };
  const first = await publish(`Première ${unique}`);
  const second = await publish(`Seconde ${unique}`);
  const put = await api(page, 'PUT', `/api/admin/actions/${first.id}/featured`, {
    version: first.version,
    featured: true,
  });
  expect(put.status).toBe(200);

  try {
    await page.goto(`/admin/actions/${second.id}`);
    const hint = page.locator('#sheet-featured-hint');
    await expect(hint).toContainText(`Remplacerait « Première ${unique} ».`);
    await verifyAccessibility(page, 'fiche d’une action');
    await expectNoHorizontalScroll(page, 'fiche d’une action');
    await page.locator('#sheet-featured-label').click();
    // Sur ordinateur, un message annulable (SPEC 032) ; au téléphone, le message de la fiche.
    if (isDesktop()) {
      await expect(page.getByText(/À la une de \d{4}-\d{4}/)).toBeVisible();
    } else {
      await expect(page.locator('#sheet-message')).toContainText(
        `« Première ${unique} » redevient une carte normale.`,
      );
    }
    await expect(hint).toContainText('Grand format, en tête de');
    await expect
      .poll(
        async () => {
          const html = await site(request, '/fr');
          const card = /<article[^>]*data-featured[^>]*>[\s\S]*?<\/article>/.exec(html)?.[0] ?? '';
          return card.includes(`Seconde ${unique}`);
        },
        { timeout: 70_000 },
      )
      .toBe(true);
    // SPEC 008.3 : en tête, photo 16:9 à côté du texte sur ordinateur, au-dessus au téléphone ; miroir en arabe.
    // Textes longs dans les deux langues (le site arabe exige titre et description) : le cas où la photo débordait.
    await translate(page, second.id, `الثانية ${unique}`);
    for (const lang of ['fr', 'ar']) {
      await expectFeaturedLayout(page, lang as 'fr' | 'ar');
    }
  } finally {
    if (before) {
      const { version } = (await api(page, 'GET', `/api/admin/actions/${before.id}`)).body;
      await api(page, 'PUT', `/api/admin/actions/${before.id}/featured`, {
        version,
        featured: true,
      });
    }
  }
});

test('FR-004 : « Publier » depuis la fiche avec un manque en français ouvre l’éditeur, qui dit lequel', async ({
  page,
  request,
}) => {
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/actions/new');
  await page.locator('#action-title-fr').fill(`Incomplète ${randomUUID().slice(0, 6)}`);
  await page.locator('#action-date').fill('2026-07-04');
  await page.locator('#button-save').click();
  await expect(page).toHaveURL(/\/edit$/);
  await page.goto(page.url().replace(/\/edit$/, ''));
  await page.locator('#button-publish').click();
  await expect(page).toHaveURL(/\/edit$/);
  await expect(page.getByRole('alert')).toContainText('Description manquante');
  await expect(page.locator('#action-description-fr')).toBeFocused();
  await expect(page.locator('#badge-status')).toHaveText('Brouillon');
});

test('FR-010 : un trésorier ne règle pas la une (403) ; sans session, 401', async ({
  page,
  request,
  playwright,
}) => {
  await signIn(page, request, 'TREASURER');
  await page.goto('/admin/');
  const path = `/api/admin/actions/${randomUUID()}/featured`;
  expect((await api(page, 'PUT', path, { version: 0, featured: true })).status).toBe(403);
  const anonymous = await playwright.request.newContext({ baseURL: new URL(page.url()).origin });
  expect((await anonymous.get('/api/admin/actions')).status()).toBe(401);
  await anonymous.dispose();
});
