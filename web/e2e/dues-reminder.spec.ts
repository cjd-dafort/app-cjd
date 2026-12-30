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
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    // Depuis une liste, la relance se fait dans le panneau (dues-sheet.spec.ts) ; ici, l'écran des relances.
    const members: { id: string; name: string }[] = await (
      await page.request.get('/api/admin/members')
    ).json();
    const id = members.find((m) => m.name === `${name} arabe`)!.id;
    await page.goto(`/admin/dues/remind?members=${id}`);
  } else {
    await page.goto('/admin/dues');
    await page
      .getByRole('searchbox', { name: /Rechercher/ })
      .locator('visible=true')
      .fill(`${name} arabe`);
    await page.getByRole('link', { name: `Relancer ${name} arabe sur WhatsApp` }).click();
  }

  const message = page.locator('#reminder-text');
  await expect(message).toHaveValue(/سبتمبر/);
  await expect(message).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#reminder-last')).toContainText('jamais');
  await verifyAccessibility(page, 'Relance');
  await expectNoHorizontalScroll(page, 'Relance');

  // Onglets au téléphone, sélecteur segmenté sur ordinateur (BO-PC-Relance).
  await page
    .getByRole((page.viewportSize()?.width ?? 0) >= 1024 ? 'radio' : 'tab', { name: 'Français' })
    .click();
  await expect(message).toHaveValue(/Ta cotisation de septembre/);
  await message.fill('Bonjour, un rappel & à bientôt');
  const popup = page.waitForEvent('popup');
  await page.locator('#reminder-open').click();
  const opened = await popup;
  await opened.waitForURL(/^https:\/\/wa\.me\/222/);
  expect(new URL(opened.url()).searchParams.get('text')).toBe('Bonjour, un rappel & à bientôt');
  await opened.close();
  await expect(
    page.getByRole('status').filter({ hasText: 'Message prêt dans WhatsApp' }),
  ).toBeVisible();
  await expect(page.locator('#reminder-last')).not.toContainText('jamais');

  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    await page.getByRole('checkbox', { name: new RegExp(`${name} 1`) }).check();
    await page.getByRole('checkbox', { name: new RegExp(`${name} 2`) }).check();
    // Le membre affiché est le dernier de la liste : ceux cochés plus haut viennent quand même ensuite.
    await expect(page.locator('#reminder-progress')).toContainText('1 sur 3 préparé');
    await page.locator('#reminder-next').click();
    await expect(page.locator('#reminder-member')).toHaveText(`${name} 1`);
    await page.locator('#reminder-next').click();
    await expect(page.locator('#reminder-member')).toHaveText(`${name} 2`);
    await expect(page.locator('#reminder-member')).toBeFocused();
  }

  // La date est sur la fiche du membre.
  await page.goto('/admin/members');
  await page
    .getByRole('searchbox', { name: /Rechercher/ })
    .locator('visible=true')
    .fill(`${name} arabe`);
  await page
    .getByRole((page.viewportSize()?.width ?? 0) >= 1024 ? 'button' : 'link', {
      name: new RegExp(`^${name} arabe`),
    })
    .locator('visible=true')
    .first()
    .click();
  await expect(page.locator('#member-last-reminder')).toContainText('aujourd’hui');
});
