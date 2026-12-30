import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  resetCash,
  resetGrants,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 015, US1 — Bilan de l'exercice, en format mobile ET desktop : le trésorier ouvre Rapports, lit les quatre chiffres,
 * le graphique mensuel et son alternative texte, change d'exercice ; aucun défilement horizontal ; un éditeur ne voit pas
 * l'entrée. Pile de développement requise (voir playwright.config.ts). Le parcours ne crée aucune opération.
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;

test.afterAll(() => {
  resetGrants();
  resetCash();
  cleanAccounts();
});

/** Appel JSON de l'API depuis la page (session et jeton CSRF du navigateur). */
async function api(
  page: Page,
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; json: any }> {
  return page.evaluate(
    async ({ method, path, body }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await response.text();
      return { status: response.status, json: text ? JSON.parse(text) : null };
    },
    { method, path, body },
  );
}

async function newSession(browser: Browser, role: 'ADMIN' | 'EDITOR' | 'TREASURER'): Promise<Page> {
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

test('le trésorier lit le bilan et change d’exercice', async ({ browser }) => {
  const treasurer = await newSession(browser, 'TREASURER');
  await treasurer.goto('/admin/reports');
  await expect(treasurer.getByRole('heading', { level: 1 })).toContainText('Rapports');
  // Ordinateur : libellés et onglets de la planche `BO-PC-Rapports`.
  const wide = (treasurer.viewportSize()?.width ?? 0) >= 1024;
  const year = treasurer.getByLabel('Exercice', { exact: true });
  await expect(year).toContainText(
    wide ? `Exercice ${YEAR}-${YEAR + 1}` : `Exercice ${YEAR}-${YEAR + 1} (en cours)`,
  );
  for (const tile of ['#reports-income', '#reports-expense']) {
    await expect(treasurer.locator(tile)).toBeVisible();
  }
  await expect(treasurer.getByText('Exercice non clôturé')).toBeVisible();
  await expect(
    treasurer.getByRole('group', { name: /Recettes et dépenses par mois/ }),
  ).toBeVisible();
  await treasurer.getByRole('button', { name: 'Voir les montants par mois' }).click();
  await expect(treasurer.locator('ui-month-bars tbody tr')).toHaveCount(12);
  if (wide) {
    // Ordinateur : la liste commune (SPEC 015.3).
    await treasurer.getByRole('tab', { name: 'Soldes par compte' }).click();
    await expect(treasurer.getByRole('region', { name: 'Soldes par compte' })).toBeVisible();
  } else {
    await expect(treasurer.getByRole('heading', { name: 'Soldes par compte' })).toBeVisible();
  }
  await verifyAccessibility(treasurer, 'Rapports');
  await expectNoHorizontalScroll(treasurer, 'Rapports');

  const options = await year.locator('option').count();
  if (options > 1) {
    const response = treasurer.waitForResponse((r) =>
      r.url().includes('/api/admin/reports/annual'),
    );
    await year.selectOption({ index: 1 });
    expect((await response).status()).toBe(200);
    await expect(treasurer.getByText('Exercice non clôturé')).toHaveCount(0);
  }
});

test('exports de l’exercice : bilan CSV et bilan de l’AG imprimable (US5, US4)', async ({
  browser,
}) => {
  const treasurer = await newSession(browser, 'TREASURER');
  // L'impression s'ouvre seule : remplacée par un témoin pour ne pas bloquer le navigateur de test.
  await treasurer.addInitScript(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed++;
    };
  });
  await treasurer.goto('/admin/reports');
  const wide = (treasurer.viewportSize()?.width ?? 0) >= 1024;
  if (wide) {
    await treasurer.getByRole('tab', { name: 'Catégories' }).click();
  }
  await expect(treasurer.getByRole('heading', { name: 'État des cotisations' })).toBeVisible();
  const download = treasurer.waitForEvent('download');
  await treasurer.locator('#reports-export-annual').click();
  expect((await download).suggestedFilename()).toBe(`bilan-${YEAR}-${YEAR + 1}.csv`);

  if (wide) {
    await treasurer.getByRole('tab', { name: 'Synthèse' }).click();
  }
  await treasurer.locator(wide ? '#reports-header-ag' : '#reports-export-ag').click();
  await expect(treasurer).toHaveURL(new RegExp(`/admin/reports/print/annual\\?year=${YEAR}$`));
  await expect(treasurer.getByRole('heading', { level: 1 })).toContainText(
    `Bilan de l’exercice ${YEAR}-${YEAR + 1}`,
  );
  await expect(treasurer.locator('#annual-print-signatures')).toContainText('Le président');
  await expect
    .poll(() => treasurer.evaluate(() => (window as unknown as { printed: number }).printed))
    .toBe(1);
  await verifyAccessibility(treasurer, 'Bilan de l’AG');
  await expectNoHorizontalScroll(treasurer, 'Bilan de l’AG');
});

test('un éditeur ne voit pas l’entrée Rapports', async ({ browser }) => {
  const editor = await newSession(browser, 'EDITOR');
  await editor.goto('/admin/more');
  await expect(editor.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(editor.getByRole('link', { name: 'Rapports' })).toHaveCount(0);
});

test('subvention : rattachement depuis le détail d’une recette, chiffres de la carte (quickstart §2)', async ({
  browser,
}) => {
  const treasurer = await newSession(browser, 'TREASURER');
  const funder = `E2E Bailleur ${randomUUID().slice(0, 8)}`;
  await treasurer.goto('/admin/reports/grants/new');
  await treasurer.getByLabel('Bailleur', { exact: true }).selectOption('OTHER');
  await treasurer.getByLabel('Nom du bailleur', { exact: true }).fill(funder);
  await treasurer.getByLabel('Objet', { exact: true }).fill('Cours du bac');
  await treasurer.getByLabel('Montant accordé (MRU)').fill('500000');
  await treasurer.getByLabel('Début', { exact: true }).fill(`${YEAR}-09-01`);
  await treasurer.getByLabel('Fin', { exact: true }).fill(`${YEAR + 1}-08-31`);
  await treasurer.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(treasurer).toHaveURL(/\/admin\/reports\/grants\/[0-9a-f-]{36}$/);
  const wide = (treasurer.viewportSize()?.width ?? 0) >= 1024;
  // Ordinateur : une ligne de la liste (SPEC 015.3) ; téléphone : une carte.
  const card = wide
    ? treasurer.getByRole('row').filter({ hasText: funder })
    : treasurer.locator('[data-grant]').filter({ hasText: funder });
  const openGrants = async () => {
    await treasurer.goto(wide ? '/admin/reports?view=grants' : '/admin/reports');
    if (wide) {
      await treasurer.getByRole('searchbox', { name: 'Rechercher' }).fill(funder);
    }
  };
  await openGrants();
  await expect(card).toContainText('Accordée');
  if (!wide) {
    await expect(card).toContainText('Reçu 0');
  }

  // Recette saisie par l'API (la caisse a ses propres parcours), puis rattachée depuis son détail.
  const account = await api(treasurer, 'POST', '/api/admin/cashbook/accounts', {
    name: `E2E Banque ${randomUUID().slice(0, 6)}`,
    type: 'BANK',
    openingBalance: 0,
  });
  expect(account.status).toBe(201);
  const income = await api(treasurer, 'POST', '/api/admin/cashbook/transactions', {
    type: 'INCOME',
    date: new Date().toISOString().slice(0, 10),
    amount: 250000,
    accountId: account.json.id,
    categoryId: '00000000-0000-7013-8000-000000000001',
    label: `Versement ${funder}`,
  });
  expect(income.status).toBe(201);
  await treasurer.goto(`/admin/cash/${income.json.id}`);
  const grantSelect = treasurer.getByLabel('Subvention', { exact: true });
  await grantSelect.selectOption({ label: `${funder} · Cours du bac` });
  await expect(treasurer.getByText('Rattachement enregistré.')).toBeVisible();

  await openGrants();
  if (wide) {
    await expect(card).toContainText(/250\s000/);
    await card.getByRole('button', { name: funder }).click();
    await treasurer.getByRole('link', { name: 'Ouvrir le détail' }).click();
  } else {
    await expect(card).toContainText(/Reçu 250\s000 · dépensé 0 \(0 %\) · reste 250\s000/);
    await card.getByRole('link', { name: /^Rapport/ }).click();
  }

  // La fiche liste l'opération ; ses parcours complets sont dans `grants.spec.ts` (SPEC 015.1).
  await expect(treasurer.getByRole('heading', { level: 1 })).toContainText(funder);
  await expect(treasurer.locator('[data-line]')).toHaveCount(1);
});
