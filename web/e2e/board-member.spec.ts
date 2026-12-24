import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  cleanAccounts,
  expectNoHorizontalScroll,
  resetMembers,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 007.1 — page d'un membre du bureau, en format mobile ET desktop : ajout avec portrait, lien au registre,
 * « Ancien », « Réactiver », suppression par un administrateur. Pile de développement requise (voir
 * playwright.config.ts).
 */
const unique = () => randomUUID().slice(0, 6);
const isDesktop = () => test.info().project.name === 'desktop';

test.afterAll(() => {
  cleanAccounts();
  resetMembers();
});

async function portrait(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 600;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#1654a6';
    context.fillRect(0, 0, 600, 600);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

const siteHtml = async (request: APIRequestContext, language = 'fr') =>
  (await request.get(`${SITE_URL}/${language}`)).text();

/** Fiche du registre « E2E … », supprimée par `resetMembers`. */
async function addRegistryMember(page: Page, name: string) {
  const status = await page.evaluate(async (memberName) => {
    const token = /XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '';
    const response = await fetch('/api/admin/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(token) },
      body: JSON.stringify({
        name: memberName,
        phone: '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0'),
        joinedOn: '2025-09-01',
        category: 'ACTIVE_MEMBER',
      }),
    });
    return response.status;
  }, name);
  expect(status).toBe(201);
}

test('un administrateur ajoute, lie, archive, réactive et supprime un membre', async ({
  page,
  request,
}) => {
  test.setTimeout(400_000);
  const name = `Membre ${unique()}`;
  const role = `Fonction ${unique()}`;
  const roleAr = `وظيفة ${unique()}`;
  const sheet = `E2E Fiche ${unique()}`;
  await signIn(page, request, 'ADMIN');
  await page.goto('/admin/board');
  await addRegistryMember(page, sheet);

  // US1.5 : nom et fonction obligatoires, erreurs sous les champs, focus sur la première.
  await page.locator('#board-add-member').click();
  await expect(page.getByRole('heading', { name: 'Ajouter un membre du bureau' })).toBeVisible();
  await page.locator('#member-save').click();
  await expect(page.locator('#member-name-error')).toBeVisible();
  await expect(page.locator('#member-role-fr-error')).toBeVisible();
  await expect(page.locator('#member-name')).toBeFocused();

  // US1.1 et FR-002 : portrait, nom, fonctions ; l'aperçu n'existe que sur ordinateur.
  await page.locator('#member-portrait-file').setInputFiles({
    name: 'portrait.jpg',
    mimeType: 'image/jpeg',
    buffer: await portrait(page),
  });
  await expect(page.locator('#member-portrait-choose')).toHaveText('Changer', { timeout: 60_000 });
  await page.locator('#member-name').fill(name);
  await page.locator('#member-role-fr').fill(role);
  await page.locator('#member-role-ar').fill(roleAr);
  await expect(page.locator('#member-preview-name')).toBeVisible({ visible: isDesktop() });
  await expect(page.locator('#member-preview-name')).toHaveText(name);
  await expect(page.locator('#member-preview-role-ar')).toHaveText(roleAr);

  // FR-001 : la fiche du registre, cherchée par son nom.
  await page.locator('#member-registry-choose').click();
  await page.locator('#member-registry-search').fill(sheet);
  await verifyAccessibility(page, 'ajout d’un membre du bureau');
  await expectNoHorizontalScroll(page, 'ajout d’un membre du bureau');
  await page.locator('button[id^="registry-"]', { hasText: sheet }).click();
  await expect(page.locator('#member-registry-current')).toHaveText(sheet);
  await page.locator('#member-save').click();
  await expect(page).toHaveURL(/\/admin\/board$/);
  await expect(page.locator('#board-message')).toContainText('enregistré');
  await expect.poll(() => siteHtml(request), { timeout: 70_000 }).toContain(name);
  await expect.poll(() => siteHtml(request, 'ar'), { timeout: 70_000 }).toContain(roleAr);
  expect(await siteHtml(request)).not.toContain(sheet);

  // US1.2 : « Ancien » quitte le site ; le lien au registre est gardé.
  await page.locator('a[id^="member-"]', { hasText: name }).click();
  await expect(page.locator('#member-registry-current')).toHaveText(sheet);
  await page.locator('#member-status-FORMER').click();
  await expect(page.locator('#member-status-hint')).toContainText('Retiré du site');
  await verifyAccessibility(page, 'page d’un membre du bureau');
  await expectNoHorizontalScroll(page, 'page d’un membre du bureau');
  await page.locator('#member-save').click();
  await expect(page.locator('#board-message')).toContainText('enregistré');
  await expect.poll(() => siteHtml(request), { timeout: 70_000 }).not.toContain(name);

  // US1.3 : « Réactiver » le ramène sur le site.
  await page.locator('#board-former-link').click();
  await expect(page.getByRole('heading', { name: 'Anciens membres du bureau' })).toBeVisible();
  const row = page.locator('li', { hasText: name });
  await expect(row).toContainText(role);
  await verifyAccessibility(page, 'anciens membres du bureau');
  await expectNoHorizontalScroll(page, 'anciens membres du bureau');
  await row.getByRole('button', { name: 'Réactiver' }).click();
  await expect(page.locator('#former-message')).toContainText('de nouveau actif');
  await expect(row).toHaveCount(0);
  await expect.poll(() => siteHtml(request), { timeout: 70_000 }).toContain(name);

  // US1.4 : la confirmation propose « Ancien », puis la suppression est inscrite au journal.
  await page.goto('/admin/board');
  await page.locator('a[id^="member-"]', { hasText: name }).click();
  await page.locator('#member-delete').click();
  await expect(page.locator('#confirmation-delete-member')).toContainText('« Ancien »');
  await page.locator('#member-delete-confirm').click();
  await expect(page.locator('#board-message')).toContainText('supprimé');
  await expect(page.locator('a[id^="member-"]', { hasText: name })).toHaveCount(0);
});

test('un éditeur ne supprime pas et ne choisit pas de fiche', async ({ page, request }) => {
  test.setTimeout(120_000);
  const name = `Membre ${unique()}`;
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/board/members/new');
  await expect(page.locator('#member-registry-readonly')).toContainText('Seul un administrateur');
  await expect(page.locator('#member-registry-choose')).toHaveCount(0);
  await page.locator('#member-name').fill(name);
  await page.locator('#member-role-fr').fill('Fonction');
  await page.locator('#member-save').click();
  await expect(page.locator('#board-message')).toContainText('enregistré');

  await page.locator('a[id^="member-"]', { hasText: name }).click();
  await expect(page.locator('#member-status-ACTIVE')).toBeVisible();
  await expect(page.locator('#member-delete')).toHaveCount(0);
});
