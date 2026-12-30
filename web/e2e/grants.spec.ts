import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  WIDTHS,
  cancelTransactions,
  cleanAccounts,
  expectNoHorizontalScroll,
  resetCash,
  resetGrants,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 015.1 — Créer et suivre une subvention, en format mobile ET desktop, un parcours par récit : saisie avec un
 * partenaire puis un bailleur libre, suivi sur la fiche, rattachement de plusieurs opérations, rapport en PDF et en
 * Excel. Pile de développement requise (voir playwright.config.ts) ; l'API doit être celle de la branche. Les
 * opérations « E2E … » sont annulées à la fin pour ne pas compter dans les chiffres de l'exercice.
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
const PERIOD = { startDate: `${YEAR}-09-01`, endDate: `${YEAR + 1}-08-31` };
const unique = () => randomUUID().slice(0, 6);
const isDesktop = () => test.info().project.name === 'desktop';

const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==',
  'base64',
);
const AGREEMENT = {
  name: 'convention.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'latin1'),
};

test.afterAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const admin = await context.newPage();
  await signIn(admin, context.request, 'ADMIN');
  await cancelTransactions(admin, 'E2E subvention');
  await context.close();
  resetGrants();
  resetCash();
  cleanAccounts();
});

async function newSession(browser: Browser, role: 'ADMIN' | 'TREASURER'): Promise<Page> {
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

/** Appel de l'API depuis la page (même origine, jeton CSRF du cookie) ; `file` : image envoyée en formulaire. */
async function api<T>(
  page: Page,
  method: string,
  path: string,
  body?: unknown,
  file?: number[],
): Promise<T> {
  return page.evaluate(
    async ({ method, path, body, file }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const headers: Record<string, string> = { 'X-XSRF-TOKEN': xsrf };
      let payload: BodyInit | undefined;
      if (file) {
        const form = new FormData();
        form.append('file', new Blob([new Uint8Array(file)], { type: 'image/png' }), 'recu.png');
        payload = form;
      } else if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        payload = JSON.stringify(body);
      }
      const response = await fetch(`/api/admin${path}`, { method, headers, body: payload });
      if (!response.ok) {
        throw new Error(`${method} ${path} → ${response.status}`);
      }
      return response.json();
    },
    { method, path, body, file },
  ) as Promise<T>;
}

interface Operation {
  id: string;
  version: number;
  status: string;
}

/** Compte et opérations « E2E » : saisies par le trésorier, dépenses validées par un administrateur. */
class Cash {
  private constructor(
    private readonly treasurer: Page,
    private readonly admin: Page,
    private readonly accountId: string,
    private readonly categories: { id: string; direction: string }[],
  ) {}

  static async open(treasurer: Page, admin: Page): Promise<Cash> {
    const account = await api<{ id: string }>(treasurer, 'POST', '/cashbook/accounts', {
      name: `E2E Banque ${unique()}`,
      type: 'BANK',
      openingBalance: 1_000_000,
    });
    const categories = await api<{ id: string; direction: string }[]>(
      treasurer,
      'GET',
      '/cashbook/categories',
    );
    return new Cash(treasurer, admin, account.id, categories);
  }

  async add(type: 'INCOME' | 'EXPENSE', label: string, amount: number): Promise<string> {
    const receipt =
      type === 'EXPENSE'
        ? await api<{ id: string }>(this.treasurer, 'POST', '/cashbook/receipts', undefined, [
            ...PHOTO,
          ])
        : null;
    const confirmedWarnings = ['DUPLICATE', 'NEGATIVE_BALANCE'];
    const created = await api<Operation>(this.treasurer, 'POST', '/cashbook/transactions', {
      type,
      date: new Date().toISOString().slice(0, 10),
      amount,
      accountId: this.accountId,
      categoryId: this.categories.find((c) => c.direction === type)!.id,
      label,
      payee: type === 'EXPENSE' ? 'Fournisseur [essai]' : null,
      receiptId: receipt?.id ?? null,
      confirmedWarnings,
    });
    if (created.status === 'PENDING') {
      await api(this.admin, 'POST', `/cashbook/transactions/${created.id}/validate`, {
        version: created.version,
        confirmedWarnings,
      });
    }
    return created.id;
  }
}

async function addGrant(page: Page, values: Record<string, unknown>): Promise<string> {
  const grant = await api<{ id: string }>(page, 'POST', '/grants', {
    funder: `E2E Bailleur ${unique()}`,
    title: 'Cours du bac [essai]',
    titleAr: null,
    grantedAmount: 500_000,
    ...PERIOD,
    status: 'ONGOING',
    agreementReference: null,
    actionId: null,
    partnerId: null,
    ...values,
  });
  return grant.id;
}

/** Partenaire « E2E » avec un logo, par la page du bureau (SPEC 007.2). */
async function addPartner(page: Page): Promise<string> {
  const name = `E2E Partenaire ${unique()}`;
  await page.goto('/admin/board/partners/new');
  const logo = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 600;
    const context = canvas.getContext('2d')!;
    context.fillStyle = 'navy';
    context.fillRect(0, 0, 600, 600);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  // Sur ordinateur, la page mène à la fiche ouverte à côté de la liste (SPEC 033).
  const desktop = test.info().project.name === 'desktop';
  await page.locator(desktop ? '#partner-logo' : '#partner-logo-file').setInputFiles({
    name: 'logo.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(logo, 'base64'),
  });
  if (desktop) {
    await expect(page.getByAltText('Logo du partenaire')).toBeVisible({ timeout: 60_000 });
    await page.locator('#sheet-name').fill(name);
    await page.locator('#sheet-save').click();
    await expect(page.locator('tr[data-row]', { hasText: name })).toBeVisible();
    return name;
  }
  await expect(page.locator('#partner-logo-choose')).toHaveText('Remplacer', { timeout: 60_000 });
  await page.locator('#partner-name').fill(name);
  await page.locator('#partner-save').click();
  await expect(page.locator('#board-message')).toContainText('enregistré');
  return name;
}

test('US1 : enregistrer une subvention liée à un partenaire, puis avec un bailleur libre', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const admin = await newSession(browser, 'ADMIN');
  const partner = await addPartner(admin);

  // US1-3 : rien n'est créé, chaque erreur est sous son champ, la saisie est conservée.
  await admin.goto('/admin/reports/grants/new');
  await expect(admin.getByRole('heading', { level: 1 })).toHaveText('Nouvelle subvention');
  await admin.getByLabel('الموضوع').fill('دروس الباكالوريا');
  if ((admin.viewportSize()?.width ?? 0) >= 1024) {
    await expect(admin.locator('#grant-save')).toBeDisabled();
    await expect(admin.locator('#grant-save-reason')).toHaveText('Indiquez un montant');
  } else {
    await admin.locator('#grant-save').click();
    for (const field of ['funder', 'title', 'amount', 'start', 'end']) {
      await expect(admin.locator(`#grant-${field}-error`)).toBeVisible();
    }
    await expect(admin.locator('#grant-funder')).toBeFocused();
  }
  await expect(admin.getByLabel('الموضوع')).toHaveValue('دروس الباكالوريا');
  await verifyAccessibility(admin, 'formulaire de subvention');
  await expectNoHorizontalScroll(admin, 'formulaire de subvention');

  // US1-1 et US1-2 : partenaire, objet dans les deux langues, convention.
  // Ordinateur et téléphone ne nomment pas les options de la même façon (planches).
  const wide = (admin.viewportSize()?.width ?? 0) >= 1024;
  await admin
    .locator('#grant-funder')
    .selectOption({ label: wide ? partner : `${partner} (partenaire)` });
  await admin.getByLabel('Objet', { exact: true }).fill('Cours du bac [essai]');
  await admin.getByLabel('Montant accordé (MRU)').fill('500 000');
  await admin.getByLabel('Début', { exact: true }).fill(PERIOD.startDate);
  await admin.getByLabel('Fin', { exact: true }).fill(PERIOD.endDate);
  await admin.locator('#grant-agreement').setInputFiles(AGREEMENT);
  await expect(admin.locator('#grant-agreement-text')).toHaveText('convention.pdf');
  await admin.locator('#grant-save').click();
  await expect(admin).toHaveURL(/\/admin\/reports\/grants\/[0-9a-f-]{36}$/);
  await expect(admin.locator('#grant-funder')).toHaveText(`${partner} (partenaire)`);
  await expect(admin.locator('#grant-title-ar')).toHaveText('دروس الباكالوريا');
  await expect(admin.locator('#grant-status')).toHaveText('Accordée');
  await expect(admin.locator('#grant-agreement')).toContainText('Ouvrir le PDF');

  // US1-4 : le même formulaire, prérempli ; retour à la fiche.
  const sheet = admin.url();
  await admin.locator('#grant-edit').click();
  await expect(admin.getByRole('heading', { level: 1 })).toHaveText('Modifier la subvention');
  await expect(admin.getByLabel('Objet', { exact: true })).toHaveValue('Cours du bac [essai]');
  if (wide) {
    await admin.getByRole('radio', { name: 'Clôturée' }).check({ force: true });
  } else {
    await admin.getByLabel('Statut', { exact: true }).selectOption({ label: 'Clôturée' });
  }
  await admin.locator('#grant-save').click();
  await expect(admin).toHaveURL(sheet);
  await expect(admin.locator('#grant-status')).toHaveText('Clôturée');
  await expect(admin.locator('#grant-allocate')).toHaveCount(0); // US3-4

  // US1-2 : « Autre bailleur… » demande son nom ; suppression après confirmation (FR-013).
  const funder = `E2E Bailleur ${unique()}`;
  await admin.goto('/admin/reports/grants/new');
  await admin
    .locator('#grant-funder')
    .selectOption({ label: wide ? 'Autre bailleur' : 'Autre bailleur…' });
  await admin.getByLabel('Nom du bailleur', { exact: true }).fill(funder);
  await admin.getByLabel('Objet', { exact: true }).fill('Bibliothèque [essai]');
  await admin.getByLabel('Montant accordé (MRU)').fill('20000');
  await admin.getByLabel('Début', { exact: true }).fill(PERIOD.startDate);
  await admin.getByLabel('Fin', { exact: true }).fill(PERIOD.endDate);
  await admin.locator('#grant-save').click();
  await expect(admin.locator('#grant-funder')).toHaveText(funder);
  await expect(admin.locator('#grant-title-ar')).toHaveText('[À CONFIRMER]');
  await admin.locator('#grant-edit').click();
  await admin.locator('#grant-delete').click();
  await admin.locator('#grant-delete-confirm').click();
  await expect(admin).toHaveURL(/\/admin\/reports$/);
  await expect(admin.locator('[data-grant]').filter({ hasText: funder })).toHaveCount(0);
});

test('US2 : suivre la subvention sur sa fiche', async ({ browser }) => {
  test.setTimeout(240_000);
  const treasurer = await newSession(browser, 'TREASURER');
  const cash = await Cash.open(treasurer, await newSession(browser, 'ADMIN'));
  const tag = unique();

  // US2-1 : reçu 250 000, dépensé 80 000 sur 500 000 accordés.
  const id = await addGrant(treasurer, { titleAr: 'دروس الباكالوريا' });
  await api(treasurer, 'POST', `/grants/${id}/allocations`, {
    transactionIds: [
      await cash.add('INCOME', `E2E subvention versement ${tag}`, 250_000),
      await cash.add('EXPENSE', `E2E subvention cahiers ${tag}`, 50_000),
      await cash.add('EXPENSE', `E2E subvention transport ${tag}`, 30_000),
    ],
  });
  await treasurer.goto(`/admin/reports/grants/${id}`);
  await expect(treasurer.locator('#grant-granted')).toHaveText(/^\s*500\s000\s*$/);
  await expect(treasurer.locator('#grant-received')).toHaveText(/^\s*250\s000\s*$/);
  await expect(treasurer.locator('#grant-spent')).toHaveText(/^\s*80\s000\s*$/);
  await expect(treasurer.locator('#grant-remaining')).toHaveText(/^\s*170\s000\s*$/);
  await expect(treasurer.locator('#grant-share')).toContainText('32 % du reçu dépensé');

  // US2-2 : listes et justificatifs numérotés, ouverts sans quitter la fiche.
  await expect(treasurer.getByRole('heading', { name: 'Recettes reçues · 1' })).toBeVisible();
  await expect(treasurer.getByRole('heading', { name: 'Dépenses financées · 2' })).toBeVisible();
  await expect(treasurer.getByRole('button', { name: /^J-02/ })).toBeVisible();
  const receipt = treasurer.getByRole('button', { name: /^J-01/ });
  await receipt.click();
  await expect(treasurer.locator('#receipt-viewer-image')).toBeVisible();
  await treasurer.locator('#receipt-viewer-close').click();
  await expect(treasurer.locator('#receipt-viewer')).toHaveCount(0);
  await expect(receipt).toBeFocused();
  await verifyAccessibility(treasurer, 'fiche de subvention');

  const viewport = treasurer.viewportSize()!;
  for (const width of WIDTHS) {
    await treasurer.setViewportSize({ width, height: 900 });
    await expectNoHorizontalScroll(treasurer, `fiche de subvention @ ${width}px`);
  }
  await treasurer.setViewportSize(viewport);

  // US2-3 : deux messages distincts, au-delà du reçu et de l'accordé.
  const over = await addGrant(treasurer, { grantedAmount: 1_000 });
  await api(treasurer, 'POST', `/grants/${over}/allocations`, {
    transactionIds: [
      await cash.add('INCOME', `E2E subvention acompte ${tag}`, 500),
      await cash.add('EXPENSE', `E2E subvention location ${tag}`, 1_500),
    ],
  });
  await treasurer.goto(`/admin/reports/grants/${over}`);
  await expect(treasurer.locator('#grant-received-overrun')).toContainText(
    /montant reçu de 1\s000\sMRU/,
  );
  await expect(treasurer.locator('#grant-overrun')).toContainText(/montant accordé de 500\sMRU/);
  await verifyAccessibility(treasurer, 'fiche de subvention en dépassement');
});

test('US3 : rattacher des opérations depuis la fiche', async ({ browser }) => {
  test.setTimeout(240_000);
  const treasurer = await newSession(browser, 'TREASURER');
  const cash = await Cash.open(treasurer, await newSession(browser, 'ADMIN'));
  const tag = unique();
  const income = await cash.add('INCOME', `E2E subvention don ${tag}`, 9_000);
  const first = await cash.add('EXPENSE', `E2E subvention livres ${tag}`, 2_000);
  const second = await cash.add('EXPENSE', `E2E subvention craies ${tag}`, 1_000);
  // Période à venir : les opérations du jour n'apparaissent qu'avec « Toutes les dates ».
  const id = await addGrant(treasurer, {
    startDate: `${YEAR + 1}-09-01`,
    endDate: `${YEAR + 2}-08-31`,
  });

  // Ordinateur : panneau « Rattacher des dépenses » de la planche, annulable ; la boîte reste au téléphone.
  if ((treasurer.viewportSize()?.width ?? 0) >= 1024) {
    const current = await addGrant(treasurer, {});
    await treasurer.goto(`/admin/reports/grants/${current}`);
    await treasurer.locator('#grant-allocate').click();
    await treasurer.getByLabel('Rechercher une dépense').fill(tag);
    await expect(treasurer.locator('[data-allocatable]')).toHaveCount(2);
    await treasurer.locator(`#allocate-${first}`).check();
    await treasurer.locator(`#allocate-${second}`).check();
    await verifyAccessibility(treasurer, 'rattacher des dépenses');
    await expectNoHorizontalScroll(treasurer, 'rattacher des dépenses');
    await expect(treasurer.locator('#allocate-confirm')).toHaveText(/Rattacher 2 dépenses/);
    await treasurer.locator('#allocate-confirm').click();
    await expect(treasurer.getByText('2 dépenses rattachées')).toBeVisible();
    await expect(treasurer.locator('#grant-spent')).toHaveText(/^\s*3\s000\s*$/);
    await treasurer.getByRole('button', { name: 'Annuler' }).click();
    await expect(treasurer.locator('#grant-spent')).toHaveText(/^\s*0\s*$/);
    return;
  }

  // US3-1 : période d'abord, recherche, type, toutes les dates.
  await treasurer.goto(`/admin/reports/grants/${id}`);
  await treasurer.locator('#grant-allocate').click();
  const lines = treasurer.locator('[data-allocatable]');
  await treasurer.getByLabel('Rechercher un libellé').fill(tag);
  await expect(treasurer.locator('#allocate-result')).toContainText('Aucune opération');
  await treasurer.locator('#allocate-all-dates').check();
  await expect(lines).toHaveCount(3);
  await expect(lines.first()).toContainText('Hors période');
  await treasurer.locator('#allocate-type-INCOME').click();
  await expect(lines).toHaveCount(1);
  await treasurer.locator(`#allocate-${income}`).check();
  await treasurer.locator('#allocate-type-EXPENSE').click();
  await expect(lines).toHaveCount(2);
  await treasurer.locator(`#allocate-${first}`).check();
  await treasurer.locator(`#allocate-${second}`).check();
  await verifyAccessibility(treasurer, 'rattacher des opérations');
  await expectNoHorizontalScroll(treasurer, 'rattacher des opérations');

  // US3-3 : une opération prise entre-temps par une autre subvention ; rien n'est rattaché, elle est nommée.
  const other = await addGrant(treasurer, {});
  await api(treasurer, 'POST', `/grants/${other}/allocations`, { transactionIds: [second] });
  await treasurer.locator('#allocate-confirm').click();
  await expect(treasurer.locator('#allocate-error')).toContainText(`E2E subvention craies ${tag}`);
  const before = await api<{ transactions: unknown[] }>(treasurer, 'GET', `/grants/${id}/report`);
  expect(before.transactions).toHaveLength(0);

  // US3-2 : les deux autres en une fois ; la fiche est à jour et le focus revient au bouton.
  await expect(treasurer.locator('#allocate-confirm')).toHaveText(/les 2 opérations/);
  await treasurer.locator('#allocate-confirm').click();
  await expect(treasurer.locator('#grant-message')).toHaveText(/2 opérations rattachées/);
  await expect(treasurer.locator('#grant-allocate')).toBeFocused();
  await expect(treasurer.locator('#grant-received')).toHaveText(/^\s*9\s000\s*$/);
  await expect(treasurer.locator('#grant-spent')).toHaveText(/^\s*2\s000\s*$/);
  const allocation = await api<{ history: unknown[] }>(treasurer, 'GET', `/allocations/${first}`);
  expect(allocation.history).toHaveLength(1);
});

test('US4 : remettre le rapport au bailleur en PDF et en Excel', async ({ browser }) => {
  test.setTimeout(180_000);
  const treasurer = await newSession(browser, 'TREASURER');
  const cash = await Cash.open(treasurer, await newSession(browser, 'ADMIN'));
  const id = await addGrant(treasurer, { titleAr: 'دروس الباكالوريا' });
  await api(treasurer, 'POST', `/grants/${id}/allocations`, {
    transactionIds: [await cash.add('INCOME', `E2E subvention rapport ${unique()}`, 4_000)],
  });
  await treasurer.goto(`/admin/reports/grants/${id}`);
  await expect(treasurer.locator('#grant-review-labels')).toContainText('relisez les libellés');
  // Dans l'en-tête sur ordinateur, en bas de l'écran au téléphone.
  await expect(treasurer.locator('header #grant-export-pdf')).toHaveCount(isDesktop() ? 1 : 0);

  // US4-1 et US4-2 : fichiers non vides, reconnus à leur signature.
  for (const [format, button, signature] of [
    ['pdf', 'Rapport PDF', '%PDF-'],
    ['xlsx', 'Excel', 'PK'],
  ] as const) {
    const download = treasurer.waitForEvent('download');
    await treasurer.getByRole('button', { name: button }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(
      new RegExp(`^rapport-subvention-\\d{4}-\\d{2}-\\d{2}\\.${format}$`),
    );
    const content = readFileSync(await file.path());
    expect(content.subarray(0, signature.length).toString('latin1')).toBe(signature);
    await expect(treasurer.locator('#grant-exporting')).toHaveCount(0);
  }

  // US4-3 : un échec est dit, la fiche reste ouverte.
  await treasurer.route('**/report.pdf', (route) => route.fulfill({ status: 500, body: '' }));
  await treasurer.getByRole('button', { name: 'Rapport PDF' }).click();
  await expect(treasurer.locator('#grant-export-error')).toContainText('n’a pas été téléchargé');
  await expect(treasurer.locator('#grant-expenses-title')).toBeVisible();
});
