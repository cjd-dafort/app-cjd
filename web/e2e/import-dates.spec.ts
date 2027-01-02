import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cancelTransactions,
  cleanAccounts,
  expectNoHorizontalScroll,
  resetCash,
  resetMembers,
  seedImportedPayment,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 038, US5 — compléter un versement repris, en format mobile ET desktop : le retrouver par le filtre, joindre son
 * justificatif, confirmer sa date. Le refus de clôture est couvert par ConfirmDateTests et closing-page.spec.
 */
test.afterAll(() => {
  resetMembers();
  resetCash();
  cleanAccounts();
});

test('un versement repris se retrouve, reçoit son justificatif puis sa date', async ({
  page,
  request,
}, info) => {
  const name = `E2E Reprise ${randomUUID().slice(0, 6)}`;
  await signIn(page, request, 'ADMIN');
  const { first, second } = seedImportedPayment(name);
  const wide = info.project.name === 'desktop';
  try {
    await page.goto('/admin/cash');
    const filter = page.locator(wide ? '#list-filter-status' : '#filter-status');
    await filter.selectOption({ label: 'Date à confirmer' });
    // Sur ordinateur, l'identifiant est celui du bouton de la ligne ; au téléphone, celui de la carte entière.
    const row = page.locator(`#row-${first}`);
    await expect(wide ? page.locator('tr').filter({ has: row }) : row).toContainText(
      'Date à confirmer',
    );
    await expect(page.locator(`#row-${second}`)).toBeVisible();
    await expectNoHorizontalScroll(page, 'caisse, dates à confirmer');

    await page.locator(`#row-${first}`).click();
    await expect(page.locator('#date-pending')).toBeVisible();
    await expect(page.locator('#confirm-date-hint')).toContainText(`${name} 2026-2027`);
    await verifyAccessibility(page, `versement repris (${info.project.name})`);
    await expectNoHorizontalScroll(page, 'versement repris');

    // Le fichier n'est joint qu'après « Joindre » ; la date reste à confirmer.
    await page.locator('#add-receipt-file').setInputFiles({
      name: 'justificatif-essai.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
    await page.locator('#add-receipt-save').click();
    await expect(page.locator('#add-receipt')).toHaveCount(0);
    await expect(page.locator('#date-pending')).toBeVisible();

    // Une date vide est refusée ; la vraie date vaut pour les deux parts.
    await page.locator('#confirm-date-save').click();
    await expect(page.locator('#confirm-date-error')).toHaveText('Indiquez la date');
    await page.locator('#confirm-date-input').fill('2026-08-20');
    await page.locator('#confirm-date-save').click();
    await expect(page.locator('#confirm-date')).toHaveCount(0);
    await expect(page.locator('#date-pending')).toHaveCount(0);

    await page.goto(`/admin/cash/${second}`);
    await expect(page.locator('#detail-title')).toBeVisible();
    await expect(page.locator('#receipt-part')).toBeVisible();
    await expect(page.locator('#date-pending')).toHaveCount(0);
    await expect(page.getByText('20 août 2026').first()).toBeVisible();
  } finally {
    await cancelTransactions(page, name);
  }
});
