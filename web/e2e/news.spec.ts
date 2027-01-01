import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  cleanAccounts,
  expectNoFrench,
  expectNoHorizontalScroll,
  expectNoVisibleCode,
  follow,
  signIn,
  uploadNewsPhoto,
  verifyAccessibility,
} from './support';

/**
 * SPEC 010 — parcours P1 des actualités, en format mobile ET desktop : un éditeur rédige une actualité en FR et AR
 * (texte mis en forme), la publie, la retrouve en tête de la section du site et sur sa page, vérifie les balises de
 * partage, modifie sans republier (le site ne change pas), puis la dépublie (404). Une date programmée passée est
 * refusée (US2). Pile de développement requise (voir playwright.config.ts).
 */
test.afterAll(() => cleanAccounts());

const isDesktop = () => test.info().project.name === 'desktop';

async function siteHtml(request: APIRequestContext, path: string) {
  const response = await request.get(`${SITE_URL}${path}`);
  return { status: response.status(), html: await response.text() };
}

async function tab(page: Page, language: 'fr' | 'ar') {
  await page.locator(`#news-tab-${language}`).click();
}

/** Choisit la photo de couverture dans l'éditeur et attend qu'elle soit envoyée. */
async function chooseCover(page: Page) {
  const data = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1800;
    canvas.height = 1200;
    canvas.getContext('2d')!.fillRect(0, 0, 1800, 1200);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  const sent = page.waitForResponse(
    (r) => r.url().endsWith('/api/admin/media') && r.request().method() === 'POST',
  );
  await page.locator('#news-cover-file').setInputFiles({
    name: 'couverture.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(data, 'base64'),
  });
  expect((await sent).status()).toBe(201);
}

test('un éditeur rédige, publie, modifie puis dépublie une actualité', async ({
  page,
  request,
  browser,
}) => {
  test.setTimeout(240_000);
  const unique = randomUUID().slice(0, 6);
  const title = `Les cours de vacances ont démarré ${unique}`;
  const slug = `les-cours-de-vacances-ont-demarre-${unique}`;
  await signIn(page, request, 'EDITOR');

  await page.goto('/admin/news');
  await expect(page.getByRole('heading', { name: 'Actualités', exact: true })).toBeVisible();
  await page.locator('#button-new-news').click();
  await expect(page.getByRole('heading', { name: 'Nouvelle actualité' })).toBeVisible();

  await page.locator('#news-date').fill('2026-08-24');
  await page.locator('#news-title-fr').fill(title);
  // SPEC 010.2 : la carte suit la saisie, et le bouton bloqué dit pourquoi (US1-1, US1-3).
  await expect(page.locator('#news-card-preview h3')).toHaveText(title);
  await page.locator('#news-mode-PUBLISHED').click();
  await expect(page.locator('#button-reason')).toHaveText('Français incomplet');
  await expect(page.locator('#button-publish')).toHaveAttribute('aria-disabled', 'true');
  await page.locator('#news-summary-fr').fill('Renforcer le niveau et préparer la rentrée.');
  await page.locator('#news-body-fr').fill('Objectifs : ');
  await page.locator('#news-body-fr').press('End');
  await page.getByRole('button', { name: 'Gras' }).first().click(); // US1.2 : barre de mise en forme
  await tab(page, 'ar');
  await page.locator('#news-title-ar').fill(`انطلاق دروس العطلة ${unique}`);
  await page.locator('#news-summary-ar').fill('تقوية المستوى.');
  await page.locator('#news-body-ar').fill('نص الخبر.');
  await tab(page, 'fr');
  await expect(page.locator('#news-body-fr')).toHaveValue('Objectifs : **texte en gras**');

  await expect(page.locator('#button-reason')).toHaveText('Photo manquante');
  await chooseCover(page);
  await expect(page.locator('#button-reason')).toHaveText('');
  await verifyAccessibility(page, 'éditeur d’actualité, saisie');
  await expectNoHorizontalScroll(page, 'éditeur d’actualité, saisie');
  await page.locator('#button-publish').click();
  await expect(page.locator('#news-message')).toContainText('Actualité publiée');
  await expect(page.locator('#news-mode-PUBLISHED')).toHaveAttribute('aria-checked', 'true');
  await page.locator('#button-preview').click();
  await expect(page.locator('#share-preview')).toContainText(title); // US3.1
  await verifyAccessibility(page, 'aperçu de l’actualité');
  await expectNoHorizontalScroll(page, 'aperçu de l’actualité');
  await page.locator('#news-preview-close').click();

  // US1.1 : en tête de la section, et sa page, avec la mise en forme et les balises de partage (US3.2).
  const home = await siteHtml(request, '/fr');
  expect(home.html.indexOf(title)).toBeGreaterThan(-1);
  const article = await siteHtml(request, `/fr/actualites/${slug}`);
  expect(article.status).toBe(200);
  expect(article.html).toContain('<strong>texte en gras</strong>');
  expect(article.html).toMatch(new RegExp(`property="og:title" content="${title}"`));
  expect(article.html).toContain('property="og:description"');
  expect((await siteHtml(request, `/ar/actualites/${slug}`)).status).toBe(200);

  // SPEC 027, FR-001 et FR-002 : la page reste lisible et navigable sans JavaScript.
  const plain = await browser.newContext({
    javaScriptEnabled: false,
    viewport: page.viewportSize(),
  });
  const reader = await plain.newPage();
  for (const lang of ['fr', 'ar']) {
    await reader.goto(`${SITE_URL}/${lang}/actualites/${slug}`);
    await expectNoVisibleCode(reader, `actualité /${lang} sans JavaScript`);
    await expect(reader.locator(`#site-menu a[href="/${lang}#contact"]`)).toBeVisible();
  }
  await plain.close();

  // Constitution VI : modifier une actualité publiée ne change pas le site avant « Publier ».
  await page.locator('#news-title-fr').fill(`${title} (modifié)`);
  await page.locator('#news-mode-DRAFT').click();
  await page.locator('#button-publish').click();
  await expect(page.locator('#news-message')).toContainText('Brouillon enregistré');
  await expect(page.locator('#button-discard')).toBeVisible();
  expect((await siteHtml(request, `/fr/actualites/${slug}`)).html).not.toContain('(modifié)');
  await page.locator('#button-discard').click();
  await expect(page.locator('#news-mode-PUBLISHED')).toHaveAttribute('aria-checked', 'true');

  // Dépublication : la page renvoie 404.
  await page.locator('#button-unpublish').click();
  // SPEC 027, US2 : la touche Entrée par réflexe laisse l'actualité en ligne.
  await expect(page.locator('#button-unpublish-cancel')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#confirmation-unpublish')).toBeHidden();
  expect((await siteHtml(request, `/fr/actualites/${slug}`)).status).toBe(200);
  await page.locator('#button-unpublish').click();
  await page.locator('#button-unpublish-confirm').click();
  await expect(page.locator('#news-mode-DRAFT')).toHaveAttribute('aria-checked', 'true');
  await expect
    .poll(async () => (await siteHtml(request, `/fr/actualites/${slug}`)).status, {
      timeout: 70_000,
    })
    .toBe(404);
});

/** Crée et publie une actualité par l'API de la session ouverte ; sans `arabic`, elle n'existe qu'en français. */
async function publish(page: Page, title: string, arabic: string | null) {
  const coverId = await uploadNewsPhoto(page);
  return page.evaluate(
    async ({ title, arabic, coverId }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const post = async (path: string, body: unknown) => {
        const response = await fetch(path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
          body: JSON.stringify(body),
        });
        if (!response.ok) throw new Error(`${path} : ${response.status}`);
        return response.json();
      };
      const created = await post('/api/admin/news', {
        coverId,
        displayDate: '2026-08-24',
        title: { fr: title, ar: arabic },
        summary: { fr: 'Résumé.', ar: arabic && 'تقوية المستوى.' },
        body: { fr: 'Texte.', ar: arabic && 'نص الخبر.' },
      });
      await post(`/api/admin/news/${created.id}/publish`, { version: created.version });
      return { id: created.id as string, slug: created.slug as string };
    },
    { title, arabic, coverId },
  );
}

async function unpublish(page: Page, id: string) {
  await page.evaluate(async (id) => {
    const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
    const current = await (await fetch(`/api/admin/news/${id}`)).json();
    await fetch(`/api/admin/news/${id}/unpublish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
      body: JSON.stringify({ version: current.version }),
    });
  }, id);
}

test('changer de langue garde l’actualité, avec et sans JavaScript (SPEC 008.1)', async ({
  page,
  request,
  browser,
}) => {
  const unique = randomUUID().slice(0, 6);
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/');
  const both = await publish(page, `Rentrée bilingue ${unique}`, `الدخول المدرسي ${unique}`);
  const french = await publish(page, `Rentrée en français ${unique}`, null);
  const viewport = test.info().project.use.viewport;
  const plain = await browser.newContext({ viewport, javaScriptEnabled: false });
  try {
    const script = await browser.newContext({ viewport });
    for (const context of [script, plain]) {
      const site = await context.newPage();
      const switchLink = site.locator('cjd-language-switch a').first();
      await site.goto(`${SITE_URL}/fr/actualites/${both.slug}`);
      await follow(switchLink, context === script);
      await expect(site).toHaveURL(`${SITE_URL}/ar/actualites/${both.slug}`);
      await expect(site.locator('html')).toHaveAttribute('lang', 'ar');
      await expect(site.locator('html')).toHaveAttribute('dir', 'rtl');
      await follow(switchLink, context === script);
      await expect(site).toHaveURL(`${SITE_URL}/fr/actualites/${both.slug}`);
      await expect(site.locator('html')).toHaveAttribute('dir', 'ltr');
    }

    const site = await script.newPage();
    const switchLink = site.locator('cjd-language-switch a').first();
    await site.goto(`${SITE_URL}/fr#news`);
    await expect(switchLink).toHaveAttribute('href', '/ar#news');
    await switchLink.click();
    await expect(site).toHaveURL(`${SITE_URL}/ar#news`);

    // Sans version arabe : l'accueil arabe, jamais une page introuvable ; l'actualité y est absente.
    await site.goto(`${SITE_URL}/fr/actualites/${french.slug}`);
    await switchLink.click();
    await expect(site).toHaveURL(`${SITE_URL}/ar`);
    await expect(site.locator(`a[href$="/${french.slug}"]`)).toHaveCount(0);
    expect((await siteHtml(request, `/ar/actualites/${french.slug}`)).status).toBe(404);
    await script.close();
  } finally {
    await plain.close();
    await unpublish(page, both.id);
    await unpublish(page, french.id);
  }
});

test('une actualité en arabe : partage, copie du lien et aucun français (SPEC 008.1)', async ({
  page,
  request,
  context,
}) => {
  const unique = randomUUID().slice(0, 6);
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/');
  const article = await publish(page, `Cours d’été ${unique}`, 'دروس العطلة');
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: SITE_URL });
    const address = `${SITE_URL}/ar/actualites/${article.slug}`;
    await page.goto(address);
    await page.getByRole('button', { name: 'نسخ الرابط' }).click();
    await expect(page.getByRole('button', { name: 'تم نسخ الرابط' })).toBeVisible();
    await expect(page.getByText('تم نسخ رابط الصفحة.')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(address);
    // Les autres actualités de la base peuvent porter des noms propres en lettres latines.
    const others = await page.locator('section[aria-labelledby="news-others"] li').allInnerTexts();
    await expectNoFrench(page, others);
    await verifyAccessibility(page, 'actualité en arabe');
    await expectNoHorizontalScroll(page, 'actualité en arabe');
  } finally {
    await unpublish(page, article.id);
  }
});

test('une date de programmation passée est refusée', async ({ page, request }) => {
  const unique = randomUUID().slice(0, 6);
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/news/new');
  await page.locator('#news-title-fr').fill(`Rentrée ${unique}`);
  await page.locator('#news-summary-fr').fill('Résumé.');
  await page.locator('#news-body-fr').fill('Texte.');
  await chooseCover(page);
  await page.locator('#news-mode-SCHEDULED').click();
  await page.locator('#news-scheduled').fill('2020-01-01T09:00');
  await page.locator('#button-publish').click();
  await expect(page.locator('#news-scheduled-error')).toHaveText(
    'La date de publication doit être dans le futur',
  );
  await page.reload();
  await expect(page.locator('#news-mode-DRAFT')).toHaveAttribute('aria-checked', 'true');
});

test('actualité non chargée : pas de formulaire, donc pas de doublon ; « Réessayer » la recharge', async ({
  page,
  request,
}) => {
  const title = `Chargement en échec ${randomUUID().slice(0, 6)}`;
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/news/new');
  await page.locator('#news-title-fr').fill(title);
  await page.locator('#button-publish').click();
  await expect(page).toHaveURL(/\/admin\/news\/[0-9a-f-]{36}$/);

  const read = /\/api\/admin\/news\/[0-9a-f-]{36}$/;
  await page.route(read, (route) => route.fulfill({ status: 503, body: '' }));
  await page.reload();
  const retry = page.getByRole('alert').getByRole('button', { name: 'Réessayer' });
  await expect(retry).toBeVisible();
  await expect(page.locator('#form-news')).toHaveCount(0);
  await expect(page.locator('#button-publish')).toHaveCount(0);
  await verifyAccessibility(page, 'actualité non chargée');
  await expectNoHorizontalScroll(page, 'actualité non chargée');

  await page.unroute(read);
  await retry.click();
  await expect(page.locator('#news-title-fr')).toHaveValue(title);
  await page.locator('#news-title-fr').fill(`${title} bis`);
  const [saved] = await Promise.all([
    page.waitForResponse((r) => read.test(r.url()) && r.request().method() !== 'GET'),
    page.locator('#button-publish').click(),
  ]);
  expect(saved.request().method()).toBe('PUT');
});

test('010.3 : sur ordinateur, tableau, aperçu du partage, export et dépublication', async ({
  page,
  request,
}) => {
  test.skip(!isDesktop(), 'vue PC (BO-PC-Actualites)');
  const title = `Aperçu du partage ${randomUUID().slice(0, 6)}`;
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/');
  await publish(page, title, null);
  await page.goto('/admin/news');

  await expect(page.getByRole('tab', { name: /Programmées/ })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill(title);
  const rows = page.locator('#list-panel tbody tr');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('À compléter');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter' }).click();
  await page.getByRole('button', { name: 'Excel (.xlsx)' }).click();
  expect((await download).suggestedFilename()).toBe('actualites.xlsx');

  await rows.locator('th button').click();
  await expect(page.locator('#list-detail-title')).toHaveText(title);
  await expectNoHorizontalScroll(page, 'liste des actualités');
  await verifyAccessibility(page, 'liste des actualités');
  await page.locator('#button-unpublish').click();
  await expect(page.locator('#button-publish')).toBeVisible();
  await page.locator('#button-edit').click();
  await expect(page.locator('#news-title-fr')).toHaveValue(title);
});

test('quitter avec une saisie non enregistrée demande confirmation (SPEC 010.2, US3)', async ({
  page,
  request,
}) => {
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/news/new');
  const close = isDesktop()
    ? page.locator('#link-close')
    : page.getByRole('link', { name: 'Retour aux actualités' });
  // US3-2 : sans changement, rien n'arrête.
  await expect(page.locator('#news-title-fr')).toBeVisible();
  await close.click();
  await expect(page).toHaveURL(/\/admin\/news$/);

  await page.goto('/admin/news/new');
  await page.locator('#news-title-fr').fill('Saisie en cours');
  await close.click();
  await expect(page.locator('#leave')).toBeVisible();
  await page.locator('#leave-stay').click();
  await expect(page).toHaveURL(/\/admin\/news\/new$/);
  await expect(page.locator('#news-title-fr')).toHaveValue('Saisie en cours');
  await close.click();
  await page.locator('#leave-discard').click();
  await expect(page).toHaveURL(/\/admin\/news$/);
});
