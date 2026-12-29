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
 * SPEC 006 — parcours P1 des actions, en format mobile ET desktop : un éditeur crée une action (photo, FR, AR), la
 * publie, la retrouve sur le site FR et AR dans son année, la réordonne, puis la dépublie. Pile de développement
 * requise (voir playwright.config.ts). Les actions créées sont supprimées avec les comptes de test.
 */
test.afterAll(() => cleanAccounts());

const isDesktop = () => test.info().project.name === 'desktop';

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

async function siteHtml(request: APIRequestContext, path: string): Promise<string> {
  return (await request.get(`${SITE_URL}${path}`)).text();
}

async function tab(page: Page, language: 'fr' | 'ar') {
  await page.locator(`#action-tab-${language}`).click();
}

test('un éditeur crée, publie, réordonne puis dépublie une action', async ({ page, request }) => {
  test.setTimeout(240_000);
  const unique = randomUUID().slice(0, 6);
  const title = `Journée d’orientation ${unique}`;
  await signIn(page, request, 'EDITOR');

  await page.goto('/admin/actions');
  await expect(page.getByRole('heading', { name: 'Actions', exact: true })).toBeVisible();
  await page.locator('#button-new-action').click();
  await expect(page.getByRole('heading', { name: 'Nouvelle action' })).toBeVisible();

  // US1.6 puis US1.2 : la date préremplit l'année ; sans titre, l'enregistrement est refusé sur le champ.
  await page.locator('#action-date').fill('2026-07-04');
  await expect(page.locator('#action-schoolYear')).toHaveValue('2025');
  await page.locator('#button-save').click();
  await expect(page.locator('#action-title-fr-error')).toHaveText('Le titre est obligatoire');

  await page.locator('#action-title-fr').fill(title);
  await page.locator('#action-place-fr').fill('Dafort');
  await page.locator('#action-description-fr').fill('Organisée avec l’AJDD.');
  await tab(page, 'ar');
  await page.locator('#action-title-ar').fill(`يوم توجيهي ${unique}`);
  await expect(page.locator('#action-description-ar-help')).toBeVisible(); // US4 : arabe incomplet signalé
  await tab(page, 'fr');

  await page
    .locator('#action-photo-file')
    .setInputFiles({ name: 'action.jpg', mimeType: 'image/jpeg', buffer: await photo(page) });
  await expect(page.locator('#action-photo-alt-fr')).toBeVisible({ timeout: 60_000 });
  await page.locator('#action-photo-alt-fr').fill(`Des bacheliers ${unique}`);
  await page.locator('#action-photo-alt-fr').blur();

  await page.locator('#button-save').click();
  await expect(page).toHaveURL(/\/admin\/actions\/[0-9a-f-]{36}\/edit$/);
  await expect(page.locator('#badge-status')).toHaveText('Brouillon');
  expect(await siteHtml(request, '/fr')).not.toContain(title); // SC-003
  await verifyAccessibility(page, 'éditeur d’action');
  await expectNoHorizontalScroll(page, 'éditeur d’action');

  // Publication : l'arabe est incomplet, l'écran le dit avant ; elle n'est pas bloquée (SPEC 006.3).
  if (isDesktop()) {
    await page.locator('#action-target-PUBLISHED').click();
  }
  await expect(page.locator('#action-arabic')).toContainText('elle ne sera pas publiée');
  await page.locator('#button-publish').click();
  await expect(page.locator('#badge-status')).toHaveText('Publié');

  await expect.poll(() => siteHtml(request, '/fr'), { timeout: 70_000 }).toContain(title);
  expect(await siteHtml(request, '/ar')).not.toContain(`يوم توجيهي ${unique}`); // SPEC 006.3, FR-006
  const site = await page.context().newPage();
  await site.goto(`${SITE_URL}/fr#actions`);
  // Les onglets n'apparaissent qu'avec au moins deux années publiées.
  if ((await site.locator('#actions-year-2025').count()) > 0) {
    // Avec d'autres années publiées en base (données locales), l'année la plus récente est affichée d'abord.
    await site.locator('#actions-year-2025').click();
    await expect(site.locator('#actions-year-2025')).toHaveAttribute('aria-selected', 'true');
  }
  await expect(site.locator('#actions article', { hasText: title })).toContainText(
    'Dafort · 4 juillet 2026',
  );
  await verifyAccessibility(site, 'section des actions du site');
  await site.close();

  // Liste : l'action est dans 2025-2026, marquée « AR incomplet » ; elle peut monter (US2.3).
  await page.goto('/admin/actions');
  await page.locator(isDesktop() ? '#list-tab-2025' : '#actions-year-2025').click();
  const row = page.locator(isDesktop() ? '#list-panel tbody tr' : 'li', { hasText: title });
  await expect(row).toContainText(isDesktop() ? 'À compléter' : 'AR incomplet');
  if (!isDesktop()) {
    const up = row.locator('[id$="-up"]');
    if ((await up.count()) > 0 && (await up.getAttribute('aria-disabled')) !== 'true') {
      await up.click();
      await expect(page.locator('#actions-announcement')).toContainText('déplacé en position');
    }
  }
  await expectNoHorizontalScroll(page, 'liste des actions');

  // US5.1 : dépublier retire l'action du site ; US5.3 : un éditeur ne supprime pas.
  await row.locator(isDesktop() ? 'th button' : 'a').click(); // fiche sur ordinateur, éditeur au téléphone
  await page.locator('#button-unpublish').click();
  await expect(page.locator('#badge-status')).toHaveText('Brouillon');
  await expect.poll(() => siteHtml(request, '/fr'), { timeout: 70_000 }).not.toContain(title);
  await expect(page.locator('#button-delete')).toHaveCount(0);
});

test('action non chargée : pas de formulaire, donc pas de doublon ; « Réessayer » la recharge (SPEC 006)', async ({
  page,
  request,
}) => {
  const title = `Chargement en échec ${randomUUID().slice(0, 6)}`;
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/actions/new');
  await page.locator('#action-date').fill('2026-07-04');
  await page.locator('#action-title-fr').fill(title);
  await page.locator('#button-save').click();
  await expect(page).toHaveURL(/\/admin\/actions\/[0-9a-f-]{36}\/edit$/);

  const read = /\/api\/admin\/actions\/[0-9a-f-]{36}$/;
  await page.route(read, (route) => route.fulfill({ status: 503, body: '' }));
  await page.reload();
  const retry = page.getByRole('alert').getByRole('button', { name: 'Réessayer' });
  await expect(retry).toBeVisible();
  await expect(page.locator('#form-action')).toHaveCount(0);
  await expect(page.locator('#button-save')).toHaveCount(0);
  await verifyAccessibility(page, 'action non chargée');
  await expectNoHorizontalScroll(page, 'action non chargée');

  await page.unroute(read);
  await retry.click();
  await expect(page.locator('#action-title-fr')).toHaveValue(title);
  await page.locator('#action-title-fr').fill(`${title} bis`);
  const [saved] = await Promise.all([
    page.waitForResponse((r) => read.test(r.url()) && r.request().method() !== 'GET'),
    page.locator('#button-save').click(),
  ]);
  expect(saved.request().method()).toBe('PUT');
  const list = await page.evaluate(async () => (await fetch('/api/admin/actions')).text());
  expect(list.split(title).length - 1).toBe(1);
});
