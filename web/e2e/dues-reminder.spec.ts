import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  readDueScale,
  resetMembers,
  restoreDueScale,
  seedMembers,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 014.3 — Relance WhatsApp, en format mobile ET desktop : message modifié, WhatsApp ouvert (adresse wa.me
 * interceptée, jamais jointe), relance notée sur la fiche ; plusieurs membres à la suite sur ordinateur.
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
let savedScale: string | null = null;

test.beforeAll(() => {
  savedScale = readDueScale(YEAR);
  // Sans délai : le mois en cours est déjà dû.
  restoreDueScale(YEAR, '500;0;STUDENT=500');
});

test.afterAll(() => {
  restoreDueScale(YEAR, savedScale);
  resetMembers();
  cleanAccounts();
});

test('relancer un membre, puis le suivant sur ordinateur', async ({ page, request, context }) => {
  const name = `E2E Rappel ${randomUUID().slice(0, 6)}`;
  seedMembers(2, name, YEAR);
  await signIn(page, request, 'TREASURER');
  await context.route('https://wa.me/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>WhatsApp</title>' }),
  );
  await page.goto('/admin/dues');
  await page
    .locator('#dues-search, #dues-search-desktop')
    .locator('visible=true')
    .fill(`${name} arabe`);
  await page
    .getByRole('link', { name: `Relancer ${name} arabe sur WhatsApp` })
    .locator('visible=true')
    .click();

  const message = page.locator('#reminder-text');
  await expect(message).toHaveValue(/سبتمبر/);
  await expect(message).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#reminder-last')).toContainText('jamais');
  await verifyAccessibility(page, 'Relance');
  await expectNoHorizontalScroll(page, 'Relance');

  await page.getByRole('tab', { name: 'Français' }).click();
  await expect(message).toHaveValue(/Ta cotisation de septembre/);
  await message.fill('Bonjour, un rappel & à bientôt');
  const popup = page.waitForEvent('popup');
  await page.locator('#reminder-open').click();
  const opened = await popup;
  await opened.waitForURL(/^https:\/\/wa\.me\/222/);
  expect(new URL(opened.url()).searchParams.get('text')).toBe('Bonjour, un rappel & à bientôt');
  await opened.close();
  await expect(page.getByRole('status').filter({ hasText: 'Relance notée' })).toBeVisible();
  await expect(page.locator('#reminder-last')).not.toContainText('jamais');

  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    await page.getByRole('checkbox', { name: new RegExp(`${name} 1`) }).check();
    await page.getByRole('checkbox', { name: new RegExp(`${name} 2`) }).check();
    await expect(page.locator('#reminder-position')).toContainText('sur 3');
    // Le membre affiché peut être le dernier de la liste : on repart du premier sélectionné.
    await page.getByRole('checkbox', { name: new RegExp(`${name} arabe`) }).uncheck();
    await expect(page.locator('#reminder-position')).toHaveText(/1 sur 2/);
    await expect(page.locator('#reminder-member')).toHaveText(`${name} 1`);
    await page.locator('#reminder-next').click();
    await expect(page.locator('#reminder-member')).toHaveText(`${name} 2`);
    await expect(page.locator('#reminder-member')).toBeFocused();
  }

  // La date est sur la fiche du membre.
  await page.goto('/admin/members');
  await page.locator('#members-search').fill(`${name} arabe`);
  await page
    .getByRole('link', { name: new RegExp(`${name} arabe`) })
    .locator('visible=true')
    .first()
    .click();
  await expect(page.locator('#member-last-reminder')).toContainText(
    String(new Date().getFullYear()),
  );
});
