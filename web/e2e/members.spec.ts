import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  openSidebarMenu,
  resetMembers,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 014.1 — Registre des membres et fiche, en format mobile ET desktop : depuis « Plus » ou le menu, le trésorier
 * ajoute un membre, le retrouve par son téléphone, met sa fiche à jour et ouvre l'encaissement ; l'export du registre
 * est réservé à l'administrateur.
 */
test.afterAll(() => {
  resetMembers();
  cleanAccounts();
});

async function newSession(browser: Browser, role: 'ADMIN' | 'TREASURER'): Promise<Page> {
  const use = test.info().project.use;
  const context = await browser.newContext({
    baseURL: use.baseURL,
    viewport: use.viewport,
    isMobile: use.isMobile,
    hasTouch: use.hasTouch,
    locale: 'fr-FR',
  });
  const page = await context.newPage();
  await signIn(page, context.request, role);
  return page;
}

test('registre : ajouter, retrouver par téléphone, modifier, encaisser', async ({ browser }) => {
  const mobile = !!test.info().project.use.isMobile;
  const suffix = randomUUID().slice(0, 6);
  const name = `E2E Registre ${suffix}`;
  const phone = '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0');
  const page = await newSession(browser, 'TREASURER');

  if (mobile) {
    await page.goto('/admin/more');
  } else {
    await openSidebarMenu(page, 'Finances');
  }
  await page.getByRole('link', { name: 'Membres', exact: true }).locator('visible=true').click();
  await expect(page).toHaveURL(/\/admin\/members$/);
  await page.locator('#members-new').click();
  await page.getByLabel('Nom', { exact: true }).fill(name);
  await page.getByLabel('Téléphone').fill(phone);
  await page.locator('#member-save').click();
  await expect(page).toHaveURL(/\/admin\/members\/[0-9a-f-]+$/);
  await expect(page.locator('#member-number')).toHaveText('Sans numéro');

  await page.goto('/admin/members');
  await page
    .getByRole('searchbox', { name: /Rechercher/ })
    .locator('visible=true')
    .fill(phone.replace(/(\d{2})(?=\d)/g, '$1 '));
  await expect(page.getByText(name).locator('visible=true')).toBeVisible();
  await verifyAccessibility(page, 'Registre des membres');
  await expectNoHorizontalScroll(page, 'Registre des membres');

  await page.getByRole(mobile ? 'link' : 'button', { name: new RegExp(`^E2E.*${suffix}`) }).click();
  await expect(page.locator('#member-save')).toBeVisible();
  // Ordinateur : la liste reste à gauche de la fiche ; téléphone : la fiche la remplace.
  await expect(
    page.getByRole('searchbox', { name: /Rechercher/ }).locator('visible=true'),
  ).toHaveCount(mobile ? 0 : 1);
  // Focus : sur le titre à l'ouverture, rendu à la ligne à la fermeture.
  const title = page.getByRole('heading', { name: new RegExp(name) });
  await expect(title).toBeFocused();
  // Le menu (ordinateur) et « Plus » (téléphone) restent marqués sur la fiche.
  await expect(
    page
      .getByRole('link', { name: mobile ? 'Plus' : 'Membres', exact: true })
      .locator('visible=true'),
  ).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: mobile ? 'Retour' : 'Fermer la fiche' }).click();
  const focused = page.locator('[id^="member-row-"]:focus, [id^="row-"]:focus');
  await expect(focused).toHaveCount(1);
  await focused.press('Enter');
  await expect(title).toBeFocused();
  await verifyAccessibility(page, 'Fiche membre à côté du registre');
  await expectNoHorizontalScroll(page, 'Fiche membre');

  await page.getByLabel('E-mail (facultatif)').fill(`e2e-${suffix}@example.test`);
  await page.locator('#member-save').click();
  await expect(page.getByRole('status').filter({ hasText: 'Fiche enregistrée' })).toBeVisible();

  // Au téléphone, « Encaisser » ouvre sa vue ; sur ordinateur, il n'apparaît que s'il y a une dette
  // (parcours : dues-sheet.spec.ts).
  if (mobile) {
    await page.locator('#member-pay').click();
    await expect(page).toHaveURL(/\/admin\/dues\/pay\?member=/);
    await expect(page.getByText(name).locator('visible=true').first()).toBeVisible();
  }

  if (!mobile) {
    await page.goto('/admin/members');
    await expect(page.getByRole('button', { name: 'Exporter' })).toHaveCount(0);
  }
  await page.context().close();
});

test('export du registre par l’administrateur', async ({ browser }) => {
  test.skip(!!test.info().project.use.isMobile, 'Export prévu sur la planche PC seulement');
  const page = await newSession(browser, 'ADMIN');
  await page.goto('/admin/members');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter' }).click();
  await page.getByRole('button', { name: 'Excel (.xlsx)' }).click();
  expect((await download).suggestedFilename()).toBe('registre-membres.xlsx');

  // Export en échec : le message est visible sur ordinateur aussi.
  await page.route('**/api/admin/members/export.xlsx', (route) => route.fulfill({ status: 500 }));
  await page.getByRole('button', { name: 'Exporter' }).click();
  await page.getByRole('button', { name: 'Excel (.xlsx)' }).click();
  await expect(page.locator('#members-notice [role=alert] p')).toBeVisible();
  await page.context().close();
});
