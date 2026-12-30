import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  readDueScale,
  resetCash,
  resetMembers,
  restoreDueScale,
  seedMembers,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 014.4 — Fiche d'un membre : sur ordinateur, encaisser et relancer sans quitter le panneau, un par un pour une
 * sélection ; au téléphone, les deux boutons ouvrent leurs vues.
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
let savedScale: string | null = null;

test.beforeAll(() => {
  savedScale = readDueScale(YEAR);
  restoreDueScale(YEAR, '500;0;STUDENT=500');
});

test.afterAll(() => {
  restoreDueScale(YEAR, savedScale);
  resetCash();
  resetMembers();
  cleanAccounts();
});

test('encaisser et relancer depuis la fiche', async ({ page, request, context }) => {
  const mobile = !!test.info().project.use.isMobile;
  const name = `E2E Fiche ${randomUUID().slice(0, 6)}`;
  seedMembers(3, name, YEAR);
  await signIn(page, request, 'ADMIN');
  await context.route('https://wa.me/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>WhatsApp</title>' }),
  );
  await page.goto('/admin/members');
  // Une base neuve n'a aucun compte de trésorerie.
  const status = await page.evaluate(
    async (account) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch('/api/admin/cashbook/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: JSON.stringify({ name: account, type: 'CASH', openingBalance: 0 }),
      });
      return response.status;
    },
    `E2E Espèces ${randomUUID().slice(0, 6)}`,
  );
  expect(status).toBe(201);
  const search = page.getByRole('searchbox', { name: /Rechercher/ }).locator('visible=true');
  await search.fill(name);

  if (mobile) {
    await page.getByRole('link', { name: new RegExp(`^${name} 1`) }).click();
    await page.locator('#member-pay').click();
    await expect(page).toHaveURL(/\/admin\/dues\/pay\?member=/);
    await page.goBack();
    await page.locator('#member-remind').click();
    await expect(page).toHaveURL(/\/admin\/dues\/remind\?member=/);
    return;
  }

  // Une sélection se traite à la suite, dans le panneau.
  await page.getByRole('checkbox', { name: `Sélectionner ${name} 1` }).check();
  await page.getByRole('checkbox', { name: `Sélectionner ${name} 2` }).check();
  await page.getByRole('button', { name: 'Encaisser', exact: true }).click();
  await expect(page.getByText('Membre 1 sur 2', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/members\/[0-9a-f-]+$/);
  const confirm = page.locator('#pay-confirm');
  await expect(confirm).toHaveText(/Encaisser \d/);
  await verifyAccessibility(page, 'Étape Encaisser');
  await expectNoHorizontalScroll(page, 'Étape Encaisser');
  await confirm.click();
  await expect(page.getByRole('status').filter({ hasText: 'encaissés pour' })).toBeVisible();
  await expect(page.getByText('Membre 2 sur 2', { exact: true })).toBeVisible();
  // Le focus suit le membre suivant, puis revient au bouton d'origine à la sortie.
  await expect(page.getByRole('heading', { name: /À encaisser/ })).toBeFocused();
  // « Annuler » : les mois redeviennent dus.
  await page.getByRole('button', { name: 'Annuler', exact: true }).last().click();
  await expect(page.getByRole('status').filter({ hasText: 'Encaissement annulé' })).toBeVisible();
  await page.locator('#pay-back').click();

  // Relance depuis le panneau.
  await page.locator('#member-remind').click();
  await expect(page.locator('#remind-text')).not.toBeEmpty();
  await verifyAccessibility(page, 'Étape Relancer');
  const popup = page.waitForEvent('popup');
  await page.locator('#remind-send').click();
  await (await popup).close();
  await expect(page.getByRole('status').filter({ hasText: 'Message prêt pour' })).toBeVisible();
  // La liste suit les flèches du panneau.
  await page.locator('#member-next').click();
  await expect(page.getByRole('heading', { name: `${name} 3` })).toBeVisible();
  await expect(page.locator('#member-next')).toBeFocused();

  // Cotisations : même étape, et « Encaisser d'avance » quand tout est payé.
  await page.goto('/admin/dues');
  await search.fill(`${name} 3`);
  await page.getByRole('button', { name: `${name} 3`, exact: true }).click();
  await page.locator('#sheet-pay').click();
  await page.locator('#pay-back').click();
  await expect(page.locator('#sheet-pay')).toBeFocused();
  await page.locator('#sheet-pay').click();
  await page.locator('#pay-confirm').click();
  await expect(page.locator('#sheet-pay')).toHaveText(/Encaisser d’avance/);
  await expectNoHorizontalScroll(page, 'Panneau des cotisations');
});
