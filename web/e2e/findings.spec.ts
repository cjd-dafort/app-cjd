import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  cleanAccounts,
  expectNoHorizontalScroll,
  instantFindings,
  resetFindings,
  restoreFindings,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 005 — parcours P1 du constat, en format mobile ET desktop (projets `mobile` et `desktop`) : saisir les chiffres
 * de départ et les résultats, refuser « admis > total », réordonner, marquer un chiffre à confirmer, prévisualiser,
 * publier, puis vérifier le site FR et AR. Pile de développement requise (voir playwright.config.ts).
 */
let instant: string;

test.beforeAll(() => {
  instant = instantFindings();
});

test.beforeEach(() => resetFindings());

test.afterAll(() => {
  restoreFindings(instant);
  cleanAccounts();
});

async function siteHtml(request: APIRequestContext, path: string): Promise<string> {
  return (await request.get(`${SITE_URL}${path}`)).text();
}

const isDesktop = () => test.info().project.name === 'desktop';

/** Champ d'un libellé : sur ordinateur les deux langues sont visibles ; au téléphone, on passe par l'onglet. */
async function fillLabel(page: Page, path: string, language: 'fr' | 'ar', value: string) {
  if (!isDesktop()) {
    await page.locator(`#findings-tab-${language}`).click();
  }
  await page
    .locator(`#findings-${path.replace(/\[(\d+)\]/g, '-$1').replace(/\./g, '-')}-label-${language}`)
    .fill(value);
}

test('un administrateur saisit, vérifie, réordonne puis publie le constat', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const unique = randomUUID().slice(0, 6);
  await signIn(page, request, 'ADMIN');
  await page.goto('/admin/findings');
  await expect(page.getByRole('heading', { name: 'Constat et résultats' })).toBeVisible();
  await expect(page.locator('#badge-status')).toHaveText('Brouillon');
  await verifyAccessibility(page, 'constat du backoffice, avant saisie');

  // Titre et texte, FR puis AR.
  await page
    .locator('#findings-title-fr')
    .fill(`Constat ${unique} : aucun élève n’a obtenu le brevet.`);
  await page
    .locator('#findings-explanation-fr')
    .fill('Nous avons répondu par des cours de soutien.');
  if (!isDesktop()) {
    await page.locator('#findings-tab-ar').click();
  }
  await page.locator('#findings-title-ar').fill(`الواقع ${unique}`);
  await page.locator('#findings-explanation-ar').fill('دروس دعم');
  if (!isDesktop()) {
    await page.locator('#findings-tab-fr').click();
  }

  // Deux chiffres de départ ; le troisième est impossible (« 2 maximum »).
  for (const [i, value, fr, ar] of [
    [0, '0 %', 'de réussite au brevet', 'نسبة النجاح'],
    [1, '14 %', 'au concours d’entrée', 'المسابقة'],
  ] as const) {
    await page.locator('#findings-add-keyFigure').click();
    await page.locator(`#findings-keyFigures-${i}-value`).fill(value);
    await fillLabel(page, `keyFigures[${i}]`, 'fr', fr);
    await fillLabel(page, `keyFigures[${i}]`, 'ar', ar);
  }
  await expect(page.locator('#findings-add-keyFigure')).toHaveAttribute('aria-disabled', 'true');

  // Deux résultats, le second saisi avec trop d'admis.
  for (const [i, admitted, total, fr] of [
    [0, '11', '23', 'candidats au bac admis en 2025'],
    [1, '40', '34', 'candidats au bac admis en 2026'],
  ] as const) {
    await page.locator('#findings-add-examResult').click();
    await page.locator(`#findings-examResults-${i}-admitted`).fill(admitted);
    await page.locator(`#findings-examResults-${i}-total`).fill(total);
    await fillLabel(page, `examResults[${i}]`, 'fr', fr);
    await fillLabel(page, `examResults[${i}]`, 'ar', `نتيجة ${i + 1}`);
  }
  if (!isDesktop()) {
    await page.locator('#findings-tab-fr').click();
  }
  await page.locator('#button-save').click();
  await expect(page.locator('#findings-examResults-1-admitted-error')).toHaveText(
    "Le nombre d'admis ne peut pas dépasser le total",
  );

  // Correction, puis 2026 remonté en tête avec « Monter » (au toucher comme au clavier).
  await page.locator('#findings-examResults-1-admitted').fill('11');
  await page.locator('#findings-examResults-1-up').click();
  await expect(page.locator('#findings-examResults-0-total')).toHaveValue('34');

  // Le résultat 2025 est à confirmer.
  await page.locator('#findings-examResults-1-toConfirm').check();
  await expect(page.locator('#badge-to-confirm')).toContainText('1 chiffre à confirmer');
  await page.locator('#button-save').click();
  await expect(
    page.getByText('Version de travail enregistrée. Le site n’a pas changé.'),
  ).toBeVisible();
  await expectNoHorizontalScroll(page, 'constat du backoffice, saisi');
  if (isDesktop()) {
    // Tableaux remplis à la largeur de bascule : le cas le plus étroit pour les 7 colonnes des résultats.
    await page.setViewportSize({ width: 1024, height: 900 });
    await expectNoHorizontalScroll(page, 'constat du backoffice, saisi @ 1024 px');
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await verifyAccessibility(page, 'constat du backoffice, saisi');

  // L'aperçu s'ouvre sur la vraie page, section du constat.
  // Sur ordinateur, la langue de l'aperçu suit la colonne qui a le focus : on se place côté français.
  await page.locator('#findings-title-fr').focus();
  const [preview] = await Promise.all([
    page.context().waitForEvent('page'),
    page.locator('#button-preview').click(),
  ]);
  await preview.waitForURL(/\?preview=.*#findings/);
  await expect(preview.locator('#banner-preview')).toBeVisible();
  await expect(preview.locator('#findings-title')).toContainText(`Constat ${unique}`);
  await preview.close();

  // Le site n'a pas changé tant que rien n'est publié.
  expect(await siteHtml(request, '/fr')).not.toContain(`Constat ${unique}`);

  // Publier : la confirmation liste le chiffre à confirmer.
  await page.locator('#button-publish').click();
  await expect(page.locator('#confirmation-findings')).toContainText('(11 / 23)');
  await page.locator('#button-publish-anyway').click();
  await expect(page.getByText('Constat publié. Le site l’affiche dans la minute.')).toBeVisible();
  await expect(page.locator('#badge-status')).toHaveText('Publié');

  // Le site affiche les valeurs publiées, en FR et en AR, dans la minute (cache de 30 s côté API).
  await expect
    .poll(async () => (await siteHtml(request, '/fr')).includes(`Constat ${unique}`), {
      timeout: 70_000,
      intervals: [2_000],
    })
    .toBe(true);
  const fr = await siteHtml(request, '/fr');
  expect(fr).toContain('14');
  expect(fr).toContain('[11]');
  expect(fr.indexOf('candidats au bac admis en 2026')).toBeLessThan(
    fr.indexOf('candidats au bac admis en 2025'),
  );
  const ar = await siteHtml(request, '/ar');
  expect(ar).toContain(`الواقع ${unique}`);
  expect(ar).toContain('النتائج الأولى');
});

test('un éditeur n’a pas accès au constat', async ({ page, request }) => {
  await signIn(page, request, 'EDITOR');
  await expect(page.getByRole('link', { name: 'Constat et résultats' })).toHaveCount(0);
  const response = await page.request.get('/api/admin/findings');
  expect(response.status()).toBe(403);
});
