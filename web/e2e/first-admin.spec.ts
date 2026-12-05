import { expect, test } from '@playwright/test';
import { lastEmail, openAccountMenu } from './support';

/**
 * SPEC 012, US4 (SC-007) : sur la pile de production de test (compose.yml + compose.test.yml), le compte créé par
 * `docker compose run --rm api create-admin e2e-admin@exemple.test` se connecte par lien magique, à travers le vrai
 * proxy (HTTPS, certificat interne de Caddy). Lancé par restore-test.yml, dans les projets `mobile` et `desktop` :
 *   E2E_BASE_URL=https://localhost E2E_STACK=production npx playwright test e2e/first-admin.spec.ts
 */
const EMAIL = process.env['E2E_FIRST_ADMIN'] ?? 'e2e-admin@exemple.test';
const MAILPIT = process.env['E2E_MAILPIT_URL'] ?? 'http://localhost:8025';

test.use({ ignoreHTTPSErrors: true });
test.skip(
  process.env['E2E_STACK'] !== 'production',
  'parcours réservé à la pile de production de test (SPEC 012)',
);

test('le premier administrateur se connecte par lien magique', async ({ page, request }) => {
  // Un lien déjà reçu (autre format d'écran) ne doit pas être relu à la place du nouveau.
  await request.delete(`${MAILPIT}/api/v1/search`, { params: { query: `to:"${EMAIL}"` } });

  await page.goto('/admin/');
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.getByLabel('Adresse e-mail').fill(EMAIL);
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Vérifiez votre boîte e-mail' }),
  ).toBeVisible();

  const { link } = await lastEmail(request, EMAIL);
  expect(link, 'lien vers le domaine de la pile').toMatch(/^https:\/\/localhost\/admin\//);
  await page.goto(link);

  await expect(page).toHaveURL(/\/admin\/$/);
  await openAccountMenu(page);
  await expect(page.getByRole('button', { name: 'Se déconnecter' })).toBeVisible();
});
