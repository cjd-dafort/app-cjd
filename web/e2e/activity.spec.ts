import { Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  resetCash,
  seedActivities,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 011.1 — Journal d'activité, en format mobile ET desktop : qui a changé quoi (US1), filtres et recherche (US2),
 * export (US3). Pile de développement requise.
 */
test.afterAll(() => {
  resetCash();
  cleanAccounts();
});

const isDesktop = () => test.info().project.name === 'desktop';
const count = (page: Page) => page.getByTestId('activity-count');
/** Une activité : ligne du tableau (ordinateur) ou élément de la liste (téléphone). */
const activities = (page: Page) =>
  isDesktop()
    ? page.locator('bo-activity-table tbody tr')
    : page.locator('bo-activity-day-list li');

async function openJournal(page: Page): Promise<void> {
  await page.goto('/admin/activity');
  await expect(page.getByRole('heading', { name: 'Journal d’activité', level: 1 })).toBeVisible();
  await expect(count(page)).toHaveText(/activités?\s*$/);
}

/** Appel de l'API avec la session de la page. */
async function call(page: Page, method: string, url: string, body?: unknown): Promise<number> {
  return page.evaluate(
    async ([m, u, b]) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch(u as string, {
        method: m as string,
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: b ? JSON.stringify(b) : undefined,
      });
      return response.status;
    },
    [method, url, body] as const,
  );
}

test('US1 : une dépense modifiée montre l’ancien et le nouveau montant, jamais le bénéficiaire', async ({
  page,
  request,
}) => {
  await signIn(page, request, 'ADMIN');
  await page.goto('/admin/cash');
  const tag = randomUUID().slice(0, 6);
  // Caisse remplie par l'API : la saisie à l'écran est couverte par operation-detail.spec.ts.
  const statuses = await page.evaluate(async (label) => {
    const base = '/api/admin/cashbook';
    const xsrf = () => decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
    const send = (method: string, url: string, body: unknown) =>
      fetch(base + url, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf() },
        body: JSON.stringify(body),
      });
    const account = await send('POST', '/accounts', {
      name: `E2E ${label}`,
      type: 'CASH',
      openingBalance: 5000,
    });
    const categories = await (await fetch(`${base}/categories`)).json();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 20;
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
    const form = new FormData();
    form.append('file', blob!, 'recu.png');
    const receipt = await fetch(`${base}/receipts`, {
      method: 'POST',
      headers: { 'X-XSRF-TOKEN': xsrf() },
      body: form,
    });
    const expense = {
      type: 'EXPENSE',
      date: new Date().toISOString().slice(0, 10),
      amount: 8500,
      accountId: (await account.json()).id,
      categoryId: categories.find((c: { direction: string }) => c.direction === 'EXPENSE').id,
      label,
      payee: 'Bénéficiaire [essai]',
      receiptId: (await receipt.json()).id,
      confirmedWarnings: [],
    };
    const created = await send('POST', '/transactions', expense);
    const { id, version } = await created.json();
    const edited = await send('PUT', `/transactions/${id}`, {
      ...expense,
      amount: 9000,
      payee: 'Autre bénéficiaire [essai]',
      version,
    });
    return [created.status, edited.status];
  }, `Sonorisation ${tag}`);
  expect(statuses).toEqual([201, 200]);

  await openJournal(page);
  const first = activities(page).first();
  await expect(first).toContainText('a modifié une opération');
  await expect(first).toContainText(`Dépense · Sonorisation ${tag} · −9`);
  await expect(first).toContainText(/8\s500\sMRU.*9\s000\sMRU/);
  await expect(first).toContainText(/bénéficiaire :\s*modifié/);
  await expect(first).not.toContainText('[essai]');
  await verifyAccessibility(page, 'journal, opération de caisse');
});

test('US1 : un changement de rôle se lit en tête, avec les deux rôles', async ({
  page,
  request,
}) => {
  await signIn(page, request, 'ADMIN');
  const name = `Boubou ${randomUUID().slice(0, 6)}`;
  const id = seedActivities(name, []);
  expect(await call(page, 'PATCH', `/api/admin/users/${id}`, { role: 'TREASURER' })).toBe(200);

  await openJournal(page);
  const first = activities(page).first();
  await expect(first).toContainText('a changé un rôle');
  await expect(first).toContainText(name);
  await expect(first).toContainText(/Éditeur.*Trésorier/);
  await expect(first).toContainText('Utilisateurs');
  if (isDesktop()) {
    await expect(page.getByRole('columnheader')).toHaveText([
      'Quand',
      'Qui',
      'Action',
      'Détail',
      'Domaine',
    ]);
    await expect(page.getByRole('link', { name: 'Retour' })).toBeHidden();
  } else {
    await expect(page.getByRole('heading', { name: 'Aujourd’hui', level: 2 })).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
    await page.getByRole('link', { name: 'Retour' }).click();
    await expect(page).toHaveURL(/\/admin\/more$/);
  }
});

for (const role of ['EDITOR', 'TREASURER'] as const) {
  test(`US1 : journal fermé au rôle ${role}`, async ({ page, request }) => {
    await signIn(page, request, role);
    await expect(page.getByRole('link', { name: 'Journal d’activité' })).toHaveCount(0);
    await page.goto('/admin/activity');
    await expect(page).toHaveURL(/\/admin\/$/);
    for (const path of ['', '/filters', '/export.csv']) {
      expect(await call(page, 'GET', `/api/admin/audit-log${path}`)).toBe(403);
    }
  });
}

test('US2 : filtres et recherche se cumulent, puis se réinitialisent', async ({
  page,
  request,
}) => {
  const token = randomUUID().slice(0, 6);
  const person = `Oumar ${token}`;
  seedActivities(person, [
    { action: 'cash.account.created', detail: `Caisse ${token} · 8\u00a0500\u00a0MRU` },
    { action: 'card.issued', detail: `CJD-0009 ${token}` },
    { action: 'cash.account.created', detail: `Ancienne ${token}`, daysAgo: 60 },
  ]);
  await signIn(page, request, 'ADMIN');
  await openJournal(page);
  const reset = page.getByRole('button', { name: 'Réinitialiser', exact: true });
  await expect(reset).toHaveCount(0);

  await page.getByLabel('Personne').selectOption({ label: person });
  await expect(count(page)).toHaveText('2 activités');
  await page.getByLabel('Période').selectOption({ label: '3 derniers mois' });
  await expect(count(page)).toHaveText('3 activités');
  await page.getByLabel('Domaine').selectOption({ label: 'Caisse' });
  await expect(count(page)).toHaveText('2 activités');
  const search = page.getByRole('searchbox', { name: 'Rechercher' });
  await search.fill('8500');
  await expect(count(page)).toHaveText('1 activité');
  await expect(activities(page)).toContainText(`Caisse ${token}`);
  await expectNoHorizontalScroll(page, 'journal filtré');

  await search.fill('introuvable');
  await expect(page.getByText('Aucune activité pour ces filtres.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exporter' })).toBeDisabled();
  await verifyAccessibility(page, 'journal sans résultat');
  await reset.click();
  await expect(search).toHaveValue('');
  await expect(page.getByLabel('Période')).toHaveValue('DAYS_30');
  await expect(reset).toHaveCount(0);
  await expect(activities(page).first()).toBeVisible();

  await page.getByLabel('Période').selectOption({ label: 'Période personnalisée' });
  await page.getByLabel('Du', { exact: true }).fill('2999-01-01');
  await page.getByLabel('Du', { exact: true }).blur();
  await expect(page.getByText('La date de début est après la date de fin.')).toBeVisible();
  await expect(activities(page).first()).toBeVisible();
  await expectNoHorizontalScroll(page, 'journal, période personnalisée');
  await verifyAccessibility(page, 'journal, période inversée');
});

test('US3 : l’export suit les filtres et laisse sa trace', async ({ page, request }) => {
  const token = randomUUID().slice(0, 6);
  seedActivities(
    `Export ${token}`,
    Array.from({ length: 60 }, (_, i) => ({ action: 'card.issued', detail: `${token} n° ${i}` })),
  );
  await signIn(page, request, 'ADMIN');
  await openJournal(page);
  await page.getByLabel('Domaine').selectOption({ label: 'Cartes' });
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill(token);
  await expect(count(page)).toHaveText('60 activités');
  await expect(page.getByText('Page 1 sur 2')).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^journal-activite-\d{4}-\d{2}-\d{2}\.csv$/);
  const lines = readFileSync(await download.path(), 'utf-8')
    .trimEnd()
    .split('\r\n');
  expect(lines[0]).toBe('\ufeffDate et heure;Personne;Action;Détail;Domaine');
  expect(lines).toHaveLength(61);
  await expect(page.getByLabel('Domaine')).toHaveValue('CARDS');

  await page.getByRole('button', { name: 'Réinitialiser', exact: true }).click();
  const trace = activities(page).first();
  await expect(trace).toContainText('a exporté le journal d’activité');
  await expect(trace).toContainText('60 lignes · Cartes');
  await expect(trace).toContainText('avec recherche');
  await expect(trace).not.toContainText(token);
});

test('accessibilité, clavier et zones tactiles', async ({ page, request }) => {
  seedActivities('Fatoumata N’Diaye Administratrice', [
    {
      action: 'cash.category.updated',
      detail: 'Transport',
      changes: [{ field: 'nom arabe', from: 'نقل', to: 'النقل', masked: false }],
    },
  ]);
  await signIn(page, request, 'ADMIN');
  await openJournal(page);
  await verifyAccessibility(page, 'journal');

  // L'ancienne valeur arabe est affichée avant la nouvelle, de gauche à droite.
  const values = activities(page)
    .filter({ hasText: 'nom arabe' })
    .first()
    .getByTestId('activity-change')
    .locator('bdi');
  const [from, to] = [await values.nth(0).boundingBox(), await values.nth(1).boundingBox()];
  expect(from!.y < to!.y || from!.x < to!.x).toBe(true);

  if (isDesktop()) {
    // Juste au-dessus de la bascule, le tableau tient dans sa carte (rien n'est coupé).
    await page.setViewportSize({ width: 1024, height: 900 });
    const overflow = await page
      .locator('bo-activity-table > div')
      .evaluate((card) => card.scrollWidth - card.clientWidth);
    expect(overflow, 'tableau coupé à 1024 px').toBeLessThanOrEqual(0);
  }

  await page.getByLabel('Personne').focus();
  for (const label of ['Domaine', 'Période', 'Rechercher']) {
    await page.keyboard.press('Tab');
    await expect(page.getByLabel(label, { exact: true })).toBeFocused();
  }
  if (!isDesktop()) {
    const targets = page.locator('#content main').locator('a, button, select, input');
    for (const target of await targets.all()) {
      const box = await target.boundingBox();
      if (box) {
        expect(Math.min(box.width, box.height), await target.innerText()).toBeGreaterThanOrEqual(
          44,
        );
      }
    }
  }
});
