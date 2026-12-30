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
 * SPEC 011 puis 030 — Tableau de bord, en format mobile ET desktop : liste « À faire » avec liens directs (US1), élément qui
 * disparaît une fois traité, raccourcis de création (US3), fil d'activité (US2), filtrage par rôle (trésorier).
 * Le journal complet a ses parcours : `activity.spec.ts`. Pile de développement requise.
 */
test.afterAll(() => {
  resetMessages();
  cleanAccounts();
});

const isDesktop = () => test.info().project.name === 'desktop';

async function deposit(request: APIRequestContext, name: string): Promise<void> {
  const response = await request.post('/api/public/messages', {
    headers: { 'X-Forwarded-For': ipFake() },
    data: {
      name,
      contact: '22 33 44 55',
      profile: 'DONOR',
      text: `Message de ${name}.`,
      language: 'FR',
    },
  });
  expect(response.status()).toBe(201);
}

test('« À faire » : un nouveau message mène à la messagerie et disparaît une fois lu', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  resetMessages();
  await deposit(request, `E2E Parent ${randomUUID().slice(0, 6)}`);
  await signIn(page, request, 'EDITOR');

  const todo = page.getByTestId('todo-NEW_MESSAGES');
  await expect(todo).toBeVisible();
  await expect(todo).toContainText(isDesktop() ? 'Répondre à 1 message' : '1 nouveau message');
  if (!isDesktop()) {
    await expect(page.getByTestId('summary')).toContainText(/demande(nt)? votre attention/);
  }
  await expectNoHorizontalScroll(page, 'tableau de bord');
  await verifyAccessibility(page, 'tableau de bord (éditeur)');

  await todo.click();
  await expect(page).toHaveURL(/\/admin\/messages/);
  // Ouvrir le message le marque lu : attendre la réponse avant de quitter la page.
  const opened = page.waitForResponse(
    (r) => /\/api\/admin\/messages\/[^/?]+$/.test(r.url()) && r.ok(),
  );
  // La ligne du tableau sur ordinateur (SPEC 034), la carte au téléphone.
  await page
    .getByRole(isDesktop() ? 'button' : 'link', { name: /E2E Parent/ })
    .first()
    .click();
  await opened;
  // L'ouverture marque le message « Lu » : attendre qu'il soit affiché, sinon quitter la page annule la requête.
  await expect(page.locator(isDesktop() ? '#message-text' : '#message-title')).toContainText(
    'E2E Parent',
  );
  await page.goto('/admin/');
  await expect(page.getByTestId('todo-NEW_MESSAGES')).toHaveCount(0);
  // Fil d'activité : présent aux deux formats, sous son titre propre à chacun.
  await expect(
    page.getByRole('heading', {
      name: isDesktop() ? 'Activité de l’équipe' : 'Dernières modifications',
    }),
  ).toBeVisible();
});

test('raccourci « Nouvelle action » : le formulaire de création s’ouvre (US3)', async ({
  page,
  request,
}) => {
  await signIn(page, request, 'EDITOR');
  const shortcut = isDesktop()
    ? page.getByTestId('dashboard-header').getByRole('link', { name: 'Nouvelle action' })
    : page.getByTestId('shortcuts').getByRole('link', { name: 'Nouvelle action' });
  await shortcut.click();
  await expect(page).toHaveURL(/\/admin\/actions\/new$/);
  if (!isDesktop()) {
    await page.goto('/admin/');
    await page.getByTestId('shortcuts').getByRole('link', { name: 'Actualité' }).click();
    await expect(page).toHaveURL(/\/admin\/news\/new$/);
  }
});

test('trésorier : ni messages, ni contenus, ni raccourcis (scénario 3)', async ({
  page,
  request,
}) => {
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

test('ordinateur : repères, « Où est l’argent » et recherche d’un membre (SPEC 030)', async ({
  page,
  request,
}) => {
  test.skip(!isDesktop(), 'blocs propres à l’ordinateur');
  await signIn(page, request, 'ADMIN');
  await expect(page.getByTestId('tiles')).toContainText('Disponible');
  await expect(page.getByTestId('tiles')).toContainText('Actions sur le site');
  await expect(page.getByRole('heading', { name: 'Où est l’argent' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Tout le journal' })).toBeVisible();
  const header = page.getByTestId('dashboard-header');
  await expect(header.getByRole('link', { name: 'Encaisser une cotisation' })).toBeVisible();

  const search = page.getByRole('searchbox', { name: 'Rechercher une action, un membre' });
  await search.fill(`zzz-${randomUUID().slice(0, 8)}`);
  await expect(page.getByRole('region', { name: 'Résultats' })).toContainText(
    'Aucune action ni aucun membre trouvé.',
  );
  await verifyAccessibility(page, 'tableau de bord, recherche ouverte');
  await search.press('Escape');
  await expect(page.getByRole('region', { name: 'Résultats' })).toHaveCount(0);
  await expectNoHorizontalScroll(page, 'tableau de bord (administrateur)');
});
