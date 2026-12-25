import { APIRequestContext, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  ipFake,
  resetMessages,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 011 — Tableau de bord, en format mobile ET desktop : liste « À faire » avec liens directs (US1), élément qui
 * disparaît une fois traité, raccourcis de création (US3), fil d'activité (US2), filtrage par rôle (trésorier), journal
 * complet de l'administrateur (FR-003). Pile de développement requise.
 */
test.afterAll(() => {
  resetMessages();
  cleanAccounts();
});

const isDesktop = () => test.info().project.name === 'desktop';

async function deposit(request: APIRequestContext, name: string): Promise<void> {
  const response = await request.post('/api/public/messages', {
    headers: { 'X-Forwarded-For': ipFake() },
    data: { name, contact: '22 33 44 55', profile: 'DONOR', text: `Message de ${name}.`, language: 'FR' },
  });
  expect(response.status()).toBe(201);
}

test('« À faire » : un nouveau message mène à la messagerie et disparaît une fois lu', async ({ page, request }) => {
  test.setTimeout(120_000);
  resetMessages();
  await deposit(request, `E2E Parent ${randomUUID().slice(0, 6)}`);
  await signIn(page, request, 'EDITOR');

  const todo = page.getByTestId('todo-NEW_MESSAGES');
  await expect(todo).toBeVisible();
  await expect(todo).toContainText('1 nouveau message');
  if (!isDesktop()) {
    await expect(page.getByTestId('summary')).toContainText(/demande(nt)? votre attention/);
  }
  await expectNoHorizontalScroll(page, 'tableau de bord');
  await verifyAccessibility(page, 'tableau de bord (éditeur)');

  await todo.click();
  await expect(page).toHaveURL(/\/admin\/messages/);
  // Ouvrir le message le marque lu : attendre la réponse avant de quitter la page.
  const opened = page.waitForResponse((r) => /\/api\/admin\/messages\/[^/?]+$/.test(r.url()) && r.ok());
  await page.getByRole('link', { name: /E2E Parent/ }).first().click();
  await opened;
  // L'ouverture marque le message « Lu » : attendre qu'il soit affiché, sinon quitter la page annule la requête.
  await expect(page.locator('#message-title')).toContainText('E2E Parent');
  await page.goto('/admin/');
  await expect(page.getByTestId('todo-NEW_MESSAGES')).toHaveCount(0);
  // Fil d'activité : présent aux deux formats, sous son titre propre à chacun.
  await expect(
    page.getByRole('heading', { name: isDesktop() ? 'Activité de l’équipe' : 'Dernières modifications' }),
  ).toBeVisible();
});

test('raccourci « Nouvelle action » : le formulaire de création s’ouvre (US3)', async ({ page, request }) => {
  await signIn(page, request, 'EDITOR');
  const shortcut = isDesktop()
    ? page.locator('bo-page-header').getByRole('link', { name: 'Nouvelle action' })
    : page.getByTestId('shortcuts').getByRole('link', { name: 'Nouvelle action' });
  await shortcut.click();
  await expect(page).toHaveURL(/\/admin\/actions\/new$/);
  if (!isDesktop()) {
    await page.goto('/admin/');
    await page.getByTestId('shortcuts').getByRole('link', { name: 'Actualité' }).click();
    await expect(page).toHaveURL(/\/admin\/news\/new$/);
  }
});

test('trésorier : ni messages, ni contenus, ni raccourcis (scénario 3)', async ({ page, request }) => {
  resetMessages();
  await deposit(request, `E2E Donateur ${randomUUID().slice(0, 6)}`);
  await signIn(page, request, 'TREASURER');
  await expect(page.getByRole('heading', { name: 'À faire' })).toBeVisible();
  await expect(page.getByTestId('todo-NEW_MESSAGES')).toHaveCount(0);
  await expect(page.getByTestId('shortcuts')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /^Actions / })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Messages récents' })).toHaveCount(0);
  await expectNoHorizontalScroll(page, 'tableau de bord (trésorier)');
});

test('administrateur : journal d’activité filtrable (FR-003)', async ({ page, request }) => {
  await signIn(page, request, 'ADMIN');
  await page.goto('/admin/activity');
  await expect(page.getByRole('heading', { name: 'Journal d’activité', level: 1 })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: /activités?$/ })).toBeVisible();
  await page.getByRole('textbox', { name: 'Du', exact: true }).fill('2000-01-01');
  await page.getByRole('textbox', { name: 'Du', exact: true }).dispatchEvent('change');
  await expectNoHorizontalScroll(page, 'journal');
  await verifyAccessibility(page, 'journal d’activité');
});
