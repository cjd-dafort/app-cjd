import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  cleanAccounts,
  expectNoHorizontalScroll,
  expectNoVisibleCode,
  signIn,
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
  if (!isDesktop()) {
    await page.locator(`#news-tab-${language}`).click();
  }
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

  await page.locator('label:has(#news-mode-PUBLISHED)').click();
  await page.locator('#button-publish').click();
  await expect(page.locator('#news-message')).toContainText('Actualité publiée');
  await expect(page.locator('#badge-status')).toHaveText('Publié');
  await expect(page.locator('#share-preview')).toContainText(title); // US3.1
  await verifyAccessibility(page, 'éditeur d’actualité');
  await expectNoHorizontalScroll(page, 'éditeur d’actualité');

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
  await page.locator('#button-save').click();
  await expect(page.locator('#badge-status')).toHaveText('Modifications non publiées');
  expect((await siteHtml(request, `/fr/actualites/${slug}`)).html).not.toContain('(modifié)');
  await page.locator('#button-discard').click();
  await expect(page.locator('#badge-status')).toHaveText('Publié');

  // Dépublication : la page renvoie 404.
  await page.locator('label:has(#news-mode-DRAFT)').click();
  await page.locator('#button-publish').click();
  // SPEC 027, US2 : la touche Entrée par réflexe laisse l'actualité en ligne.
  await expect(page.locator('#button-unpublish-cancel')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#confirmation-unpublish')).toBeHidden();
  expect((await siteHtml(request, `/fr/actualites/${slug}`)).status).toBe(200);
  await page.locator('#button-publish').click();
  await page.locator('#button-unpublish-confirm').click();
  await expect(page.locator('#badge-status')).toHaveText('Brouillon');
  await expect
    .poll(async () => (await siteHtml(request, `/fr/actualites/${slug}`)).status, {
      timeout: 70_000,
    })
    .toBe(404);
});

test('une date de programmation passée est refusée', async ({ page, request }) => {
  const unique = randomUUID().slice(0, 6);
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/news/new');
  await page.locator('#news-title-fr').fill(`Rentrée ${unique}`);
  await page.locator('#news-summary-fr').fill('Résumé.');
  await page.locator('#news-body-fr').fill('Texte.');
  await page.locator('label:has(#news-mode-SCHEDULED)').click();
  await page.locator('#news-scheduled').fill('2020-01-01T09:00');
  await page.locator('#button-publish').click();
  await expect(page.locator('#news-scheduled-error')).toHaveText(
    'La date de publication doit être dans le futur',
  );
  await expect(page.locator('#badge-status')).toHaveText('Brouillon');
});
