import { test } from '@playwright/test';
import { cleanAccounts, openAccountMenu, signIn, verifyAccessibility } from './support';

/** SPEC 001.2 — axe-core (WCAG 2.2 AA, contrastes inclus) sur « Mon compte », mobile et desktop. */
test.afterAll(() => cleanAccounts());

test('Mon compte : aucune violation axe-core', async ({ page, request }, testInfo) => {
  await signIn(page, request, 'TREASURER');
  await openAccountMenu(page);
  await page
    .getByRole('link', { name: /Mon compte/ })
    .first()
    .click();
  await page.getByRole('heading', { name: 'Mon compte', level: 1 }).waitFor();
  await verifyAccessibility(page, `Mon compte (${testInfo.project.name})`);
});
