import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  addGrant,
  cleanAccounts,
  expectNoHorizontalScroll,
  grantFunder,
  removeGrant,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 007.2 — page d'un partenaire, au téléphone (ordinateur : `board-desktop.spec.ts`) : ajout avec logo, masquage, remplacement du logo,
 * note de subvention, suppression par un administrateur. Pile de développement requise (voir playwright.config.ts).
 */
const unique = () => randomUUID().slice(0, 6);
let grantTitle = '';

test.afterAll(() => {
  if (grantTitle) {
    removeGrant(grantTitle);
  }
  cleanAccounts();
});

test.beforeEach(() =>
  test.skip(test.info().project.name !== 'mobile', 'ordinateur : board-desktop.spec.ts'),
);

async function logo(page: Page, color: string): Promise<Buffer> {
  const base64 = await page.evaluate((fill) => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 600;
    const context = canvas.getContext('2d')!;
    context.fillStyle = fill;
    context.fillRect(0, 0, 600, 600);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, color);
  return Buffer.from(base64, 'base64');
}

async function choose(page: Page, color: string) {
  await page
    .locator('#partner-logo-file')
    .setInputFiles({ name: 'logo.jpg', mimeType: 'image/jpeg', buffer: await logo(page, color) });
}

const siteHtml = async (request: APIRequestContext) => (await request.get(`${SITE_URL}/fr`)).text();

async function openPartners(page: Page) {
  // Les partenaires sont un onglet ; la page d'un partenaire y ramène directement.
  await expect(page.locator('#board-tab-partners')).toHaveAttribute('aria-selected', 'true');
}

test('un administrateur ajoute, masque et supprime un partenaire bailleur', async ({
  page,
  request,
}) => {
  test.setTimeout(300_000);
  const name = `Partenaire ${unique()}`;
  const link = `https://exemple.org/${unique()}`;
  await signIn(page, request, 'ADMIN');

  // US1.5 : nom et logo obligatoires, erreurs sous les champs.
  await page.goto('/admin/board/partners/new');
  await expect(page.getByRole('heading', { name: 'Ajouter un partenaire' })).toBeVisible();
  await page.locator('#partner-save').click();
  await expect(page.locator('#partner-logo-error')).toBeVisible();
  await expect(page.locator('#partner-name-error')).toBeVisible();

  // US1.1 : le logo apparaît sur le site.
  await choose(page, '#1654a6');
  await expect(page.locator('#partner-logo-choose')).toHaveText('Remplacer', { timeout: 60_000 });
  await page.locator('#partner-name').fill(name);
  await page.locator('#partner-link').fill(link);
  await verifyAccessibility(page, 'ajout d’un partenaire');
  await expectNoHorizontalScroll(page, 'ajout d’un partenaire');
  await page.locator('#partner-save').click();
  await expect(page).toHaveURL(/\/admin\/board#partners$/);
  await expect(page.locator('#board-message')).toContainText('enregistré');
  await openPartners(page);
  await expect.poll(() => siteHtml(request), { timeout: 70_000 }).toContain(link);

  // US1.3 et US1.4 : note de subvention, logo remplacé.
  grantTitle = `Subvention ${unique()}`;
  addGrant(name, grantTitle);
  const row = page.locator('a[id^="partner-"]', { hasText: name });
  await row.click();
  await expect(page.getByRole('heading', { name: 'Modifier un partenaire' })).toBeVisible();
  await expect(page.locator('#partner-funding')).toContainText(grantTitle);
  const image = page.getByAltText('Logo actuel');
  const before = await image.getAttribute('src');
  await choose(page, '#f5b400');
  await expect.poll(() => image.getAttribute('src'), { timeout: 60_000 }).not.toBe(before);

  // US1.2 : masqué, il quitte le site et reste dans la liste.
  await page.locator('label', { has: page.locator('#partner-visible') }).click();
  await expect(page.locator('#partner-visible-hint')).toHaveText('Masqué du site, gardé ici.');
  await verifyAccessibility(page, 'page d’un partenaire');
  await expectNoHorizontalScroll(page, 'page d’un partenaire');
  await page.locator('#partner-save').click();
  await expect(page.locator('#board-message')).toContainText('enregistré');
  await expect(row).toContainText('Masqué');
  await expect.poll(() => siteHtml(request), { timeout: 70_000 }).not.toContain(link);

  // FR-001 et FR-005 : confirmation, puis suppression ; le nom du bailleur reste.
  await row.click();
  await page.locator('#partner-delete').click();
  await expect(page.locator('#confirmation-delete-partner')).toContainText('déjà masqué');
  await page.locator('#partner-delete-confirm').click();
  await expect(page.locator('#board-message')).toContainText('supprimé');
  await expect(row).toHaveCount(0);
  expect(grantFunder(grantTitle)).toBe(name);
});

test('un éditeur ne supprime pas un partenaire', async ({ page, request }) => {
  test.setTimeout(180_000);
  const name = `Partenaire ${unique()}`;
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/board/partners/new');
  await choose(page, '#1654a6');
  await expect(page.locator('#partner-logo-choose')).toHaveText('Remplacer', { timeout: 60_000 });
  await page.locator('#partner-name').fill(name);
  await page.locator('#partner-save').click();
  await expect(page.locator('#board-message')).toContainText('enregistré');

  await page.locator('a[id^="partner-"]', { hasText: name }).click();
  await expect(page.locator('#partner-name')).toHaveValue(name);
  await expect(page.locator('#partner-delete')).toHaveCount(0);
  await page.locator('#partner-cancel').click();
  await expect(page).toHaveURL(/\/admin\/board#partners$/);
});
