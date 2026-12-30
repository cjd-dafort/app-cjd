import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  resetCash,
  openSidebarMenu,
  signIn,
  verifyAccessibility,
} from './support';
import { checkList } from './list-contract';

/**
 * SPEC 013 — Caisse, en format mobile ET desktop : le trésorier crée un compte, saisit une dépense avec la photo du
 * justificatif ; un administrateur la valide et le solde baisse ; transfert entre deux comptes ; export CSV. Pile de
 * développement requise (voir playwright.config.ts). Les écritures ne sont jamais supprimées : les comptes « E2E … »
 * sont désactivés en fin de parcours.
 */
test.afterAll(() => {
  resetCash();
  cleanAccounts();
});

const isDesktop = () => test.info().project.name === 'desktop';

/** Photo de justificatif : PNG 2 × 2 valide (l'API la réencode en JPEG sans métadonnées). */
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==',
  'base64',
);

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

async function createCashAccount(page: Page, name: string, type: string, opening: string) {
  await page.locator('#manage-accounts').click();
  const dialog = page.locator('#accounts-dialog');
  await dialog.getByRole('button', { name: 'Ajouter un compte' }).click();
  await dialog.getByLabel('Nom du compte').fill(name);
  await dialog.getByLabel('Type').selectOption(type);
  await dialog.getByLabel('Solde d’ouverture (MRU)').fill(opening);
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog.getByRole('status')).toContainText(`Compte « ${name} » créé.`);
  await dialog.getByRole('button', { name: 'Fermer la fenêtre' }).click();
}

/** Par l'API : 12 recettes « été », puis un « lot » d'une recette et de deux dépenses à valider. Rend leur nombre. */
async function seedOperations(page: Page, tag: string): Promise<number> {
  return page.evaluate(
    async ({ tag, photo }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const base = '/api/admin/cashbook';
      const call = async (path: string, body: object | FormData) => {
        const form = body instanceof FormData;
        const response = await fetch(base + path, {
          method: 'POST',
          headers: {
            'X-XSRF-TOKEN': xsrf,
            ...(form ? {} : { 'Content-Type': 'application/json' }),
          },
          body: form ? body : JSON.stringify(body),
        });
        if (!response.ok) {
          throw new Error(`${path} : ${response.status} ${await response.text()}`);
        }
        return response.json();
      };
      const account = await call('/accounts', {
        name: `E2E Liste ${tag}`,
        type: 'CASH',
        openingBalance: 20_000,
      });
      const categories: { id: string; direction: string; selectable: boolean }[] = await (
        await fetch(`${base}/categories`)
      ).json();
      const category = (direction: string) =>
        categories.find((c) => c.direction === direction && c.selectable)!.id;
      const date = new Date().toISOString().slice(0, 10);
      const common = { date, accountId: account.id, payee: 'Essai' };
      let count = 0;
      const income = (label: string, amount: number) =>
        call('/transactions', {
          ...common,
          type: 'INCOME',
          amount,
          categoryId: category('INCOME'),
          label,
        }).then(() => count++);
      for (let i = 1; i <= 12; i++) {
        await income(`E2E été ${tag} n° ${i}`, i * 10);
      }
      await income(`E2E lot ${tag} recette`, 50);
      // Au-dessus du seuil de validation (5 000 MRU) : les deux dépenses attendent une décision.
      for (const [amount, mark] of [
        [6000, 100],
        [7000, 200],
      ]) {
        const form = new FormData();
        const bytes = Uint8Array.from(atob(photo), (c) => c.charCodeAt(0));
        form.append('file', new Blob([bytes], { type: 'image/png' }), 'recu.png');
        const receipt = await call('/receipts', form);
        await call('/transactions', {
          ...common,
          type: 'EXPENSE',
          amount,
          categoryId: category('EXPENSE'),
          label: `E2E lot ${tag} dépense ${mark}`,
          receiptId: receipt.id,
        });
        count++;
      }
      return count;
    },
    { tag, photo: PHOTO.toString('base64') },
  );
}

/** Solde d'un compte : carte au téléphone, indicateur de la ligne du haut sur ordinateur (SPEC 011.2). */
function accountCard(page: Page, name: string) {
  return page
    .locator(isDesktop() ? '#cash-strip > div' : 'button[aria-pressed]')
    .filter({ hasText: name });
}

async function openNew(page: Page, type: 'Recette' | 'Dépense' | 'Transfert') {
  // Barre d'actions de l'en-tête (ordinateur) ou saisie rapide (téléphone) : même libellé, même adresse.
  await page
    .getByRole('link', { name: type, exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/admin\/cash\/new\?type=/);
}

test('le trésorier saisit une dépense justifiée, un administrateur la valide, le solde baisse', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const id = randomUUID().slice(0, 6);
  const cash = `E2E Espèces ${id}`;
  const bank = `E2E Banque ${id}`;

  // 1. Trésorier : la caisse est dans sa navigation, pas les contenus du site.
  await signIn(page, request, 'TREASURER');
  await openSidebarMenu(page, 'Finances');
  await page.getByRole('link', { name: 'Caisse' }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/admin\/cash$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Caisse' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Actualités' })).toHaveCount(0);

  await createCashAccount(page, cash, 'CASH', '10000');
  await createCashAccount(page, bank, 'BANK', '0');
  await expect(accountCard(page, cash)).toContainText(/10\s000/);

  // 2. Dépense avec photo : en attente, solde inchangé. SC-001 : moins de 2 minutes au téléphone.
  const started = Date.now();
  await openNew(page, 'Dépense');
  await page.getByLabel('Montant').fill('6000');
  await page.getByRole('radio', { name: new RegExp(cash) }).click();
  await page.getByLabel('Catégorie').selectOption({ index: 1 });
  await page.getByLabel('Libellé').fill(`E2E cahiers ${id}`);
  await page.getByLabel('Payé à').fill('Librairie [essai]');
  await page.locator('#receipt-file').setInputFiles({
    name: 'recu.png',
    mimeType: 'image/png',
    buffer: PHOTO,
  });
  await expect(page.locator('#receipt-name')).toHaveText('recu.png');
  await page.getByRole('button', { name: 'Enregistrer la dépense' }).click();
  await expect(page).toHaveURL(/\/admin\/cash\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: 'Dépense à valider' })).toBeVisible();
  expect(
    Date.now() - started,
    'SC-001 : saisie d’une dépense justifiée en moins de 2 min',
  ).toBeLessThan(120_000);
  const expenseUrl = new URL(page.url()).pathname;
  // Le trésorier ne décide pas.
  await expect(page.getByRole('button', { name: 'Valider', exact: true })).toHaveCount(0);
  await page.goto('/admin/cash');
  await expect(accountCard(page, cash)).toContainText(/10\s000/);
  // Téléphone : bandeau ; ordinateur : onglet « À valider », fiche sans décision pour le trésorier (SPEC 011.2).
  const expenseId = expenseUrl.split('/').pop()!;
  if (isDesktop()) {
    await expect(page.locator('#pending-banner')).toHaveCount(0);
    await page.getByRole('tab', { name: /^À valider/ }).click();
    await page.locator(`#row-${expenseId}`).click();
    await expect(page.locator('#detail-page')).toBeVisible();
    await expect(page.locator('#transaction-validate')).toHaveCount(0);
  } else {
    await expect(page.locator('#pending-banner')).toBeVisible();
  }
  await verifyAccessibility(page, `caisse (${test.info().project.name})`);
  await expectNoHorizontalScroll(page, 'caisse');

  // 3. Administrateur : voit le justificatif sans quitter l'écran et valide.
  const admin = await newSession(browser, 'ADMIN');
  if (isDesktop()) {
    // Depuis la liste : la fiche s'ouvre à droite, sans quitter l'écran (SPEC 011.2, US2).
    await admin.goto('/admin/cash?status=PENDING');
    await expect(admin.getByRole('tab', { name: /^À valider/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await admin.locator(`#row-${expenseId}`).click();
    await expect(admin.locator('#list-detail-title')).toBeFocused();
    await expect(admin.locator('#list-detail-title')).toHaveText(`E2E cahiers ${id}`);
    await expect(admin).toHaveURL(/\/admin\/cash\?status=PENDING$/);
  } else {
    await admin.goto(expenseUrl);
  }
  // Sur ordinateur, le justificatif s'affiche dans la fiche à la demande (BO-PC-Justificatif).
  if (isDesktop()) {
    await admin.locator('#receipt-show').click();
  }
  await expect(admin.getByRole('img', { name: 'Justificatif de l’opération' })).toBeVisible();
  await verifyAccessibility(admin, `dépense à valider (${test.info().project.name})`);
  await expectNoHorizontalScroll(admin, 'dépense à valider');
  if (isDesktop()) {
    await admin.locator('#receipt-back').click();
  }
  // SPEC 011.3, US1 et US3 : le refus nomme la dépense, et un motif commencé est protégé.
  await admin.locator('#transaction-reject').click();
  await expect(admin.locator('#reject-title')).toHaveText('Refuser cette dépense ?');
  await admin.locator('#decision-reason').fill('Pièce illisible');
  await admin.getByRole('button', { name: 'Retour', exact: true }).click();
  await expect(admin.locator('#unsaved-warning')).toContainText(
    'Des modifications ne sont pas enregistrées.',
  );
  await expectNoHorizontalScroll(admin, 'motif non enregistré');
  await admin.locator('#unsaved-discard').click();
  await expect(admin.locator('#decision-reason')).toHaveCount(0);

  // Validation réversible : « Annuler » dans le message remet la dépense à valider.
  await admin.getByRole('button', { name: 'Valider', exact: true }).click();
  const toast = admin.locator('bo-toast-host');
  await expect(toast).toContainText('Dépense validée.');
  // 360 px : le message tient à l'écran, « Annuler » reste atteignable.
  if (!isDesktop()) {
    await admin.setViewportSize({ width: 360, height: 740 });
    await expectNoHorizontalScroll(admin, 'message « Annuler »');
  }
  await toast.getByRole('button', { name: 'Annuler' }).click();
  await expect(toast).toContainText('Validation annulée.');
  if (isDesktop()) {
    await admin.locator(`#row-${expenseId}`).click();
  }
  await admin.getByRole('button', { name: 'Valider', exact: true }).click();
  await expect(toast).toContainText('Dépense validée.');
  if (isDesktop()) {
    // La ligne quitte l'onglet « À valider » : la fiche se ferme et le message reste.
    await expect(admin.locator('aside[aria-labelledby="list-detail-title"]')).toHaveCount(0);
    await admin.goto(expenseUrl);
  }
  await expect(admin.getByText(/Validée par Administrateur de test/)).toBeVisible();
  await admin.goto('/admin/cash');
  await expect(accountCard(admin, cash)).toContainText(/4\s000/);
  // FR-019 : la dépense validée entre dans le solde du mois du compte.
  if (isDesktop()) {
    await admin.getByLabel('Compte', { exact: true }).selectOption({ label: cash });
    await admin.getByLabel('Période', { exact: true }).selectOption('MONTH');
    await expect(admin.locator('#cash-period-totals')).toContainText(/Solde du mois\s*−6\s000/);
    await admin.getByRole('button', { name: 'Effacer', exact: true }).click();
  } else {
    await accountCard(admin, cash).click();
    await expect(admin.locator('#journal-footer')).toContainText(/Solde du mois\s*−6\s000/);
    await accountCard(admin, cash).click();
  }

  // 4. Transfert entre les deux comptes : deux soldes modifiés.
  await openNew(admin, 'Transfert');
  await admin.getByLabel('Montant').fill('1000');
  await admin
    .getByRole('radiogroup', { name: 'Depuis' })
    .getByRole('radio', { name: new RegExp(cash) })
    .click();
  await admin
    .getByRole('radiogroup', { name: 'Vers' })
    .getByRole('radio', { name: new RegExp(bank) })
    .click();
  await admin.getByLabel('Libellé').fill(`E2E transfert ${id}`);
  await admin.getByRole('button', { name: 'Enregistrer le transfert' }).click();
  await expect(admin.getByRole('heading', { name: /^Opération/ })).toBeVisible();
  await admin.goto('/admin/cash');
  await expect(accountCard(admin, cash)).toContainText(/3\s000/);
  await expect(accountCard(admin, bank)).toContainText(/1\s000/);

  // 5. Téléphone : journal filtré sur le compte, puis export CSV des lignes filtrées (inchangé, FR-013).
  if (!isDesktop()) {
    await accountCard(admin, cash).click();
    await expect(accountCard(admin, cash)).toHaveAttribute('aria-pressed', 'true');
    await admin.locator('#filter-period').selectOption('ALL');
    await expect(admin.getByText(`E2E cahiers ${id}`).first()).toBeVisible();
    const href = await admin.locator('#export-csv').getAttribute('href');
    const csv = await admin.request.get(href!);
    expect(csv.status()).toBe(200);
    expect(csv.headers()['content-type']).toContain('text/csv');
    expect(await csv.text()).toContain(`E2E cahiers ${id}`);
    await expect(admin.locator('table')).toHaveCount(0);
  }
  await admin.context().close();
});

test('sur ordinateur, la saisie s’ouvre en page entière ; « Annuler » ramène à la liste (FR-017)', async ({
  page,
  request,
}) => {
  test.skip(!isDesktop(), 'pages entières : format ordinateur');
  await signIn(page, request, 'TREASURER');
  await page.goto('/admin/cash');
  await openNew(page, 'Dépense');
  await expect(page.locator('ui-data-list')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Fil d’Ariane' })).toContainText('Caisse');
  await expect(page.getByText('Glissez une image ou un PDF ici')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Effet sur le compte' })).toBeVisible();
  await verifyAccessibility(page, 'saisie (desktop)');
  await expectNoHorizontalScroll(page, 'saisie (desktop)');
  await page.locator('#transaction-cancel').click();
  await expect(page).toHaveURL(/\/admin\/cash$/);
  await expect(page.locator('ui-data-list > section')).toBeFocused();
});

test('sur ordinateur : liste commune, validation groupée et exports (SPEC 011.2)', async ({
  page,
  browser,
  request,
}) => {
  test.skip(!isDesktop(), 'liste commune : format ordinateur');
  test.setTimeout(180_000);
  const tag = randomUUID().slice(0, 6);
  await signIn(page, request, 'TREASURER');
  await page.goto('/admin/cash');
  const seeded = await seedOperations(page, tag);
  await page.reload();

  // Modèle commun : tri, recherche, pagination, clavier, sans défilement (SC-001).
  await checkList(page, {
    search: `ÉTÉ ${tag.toUpperCase()}`,
    results: 12,
    tab: 'Recettes',
    filter: { key: 'status', option: 'Enregistrée' },
  });

  // Le trésorier exporte mais ne valide pas.
  await page.getByRole('checkbox', { name: 'Tout sélectionner sur cette page' }).check();
  await expect(page.locator('[data-list-selection]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Valider', exact: true })).toHaveCount(0);

  // Administrateur : trois lignes cochées, dont deux dépenses à valider ; seules ces deux-là changent.
  const admin = await newSession(browser, 'ADMIN');
  await admin.goto('/admin/cash');
  await admin.getByRole('searchbox', { name: 'Rechercher' }).fill(`lot ${tag}`);
  await expect(admin.locator('[data-list-range]')).toHaveText('1 à 3 sur 3');
  await admin.getByRole('checkbox', { name: 'Tout sélectionner sur cette page' }).check();
  await admin.getByRole('button', { name: 'Valider', exact: true }).click();
  // SPEC 011.3 : la validation groupée part aussitôt, et « Annuler » la reprend en entier.
  const toast = admin.locator('bo-toast-host');
  await expect(toast).toContainText('2 dépenses validées.');
  await expect(admin.getByRole('row').filter({ hasText: 'Validée' })).toHaveCount(2);
  await toast.getByRole('button', { name: 'Annuler' }).click();
  await expect(toast).toContainText('Validation annulée.');
  await expect(admin.getByRole('row').filter({ hasText: 'Validée' })).toHaveCount(0);
  await verifyAccessibility(admin, 'annulation d’une validation groupée');

  // Un motif commencé dans la fiche est protégé avant de changer de ligne.
  await admin.getByRole('button', { name: `E2E lot ${tag} dépense 100`, exact: true }).click();
  await admin.locator('#transaction-reject').click();
  await admin.locator('#decision-reason').fill('Pièce illisible');
  await admin.getByRole('button', { name: `E2E lot ${tag} dépense 200`, exact: true }).click();
  await admin.locator('#unsaved-stay').click();
  await expect(admin.locator('#decision-reason')).toHaveValue('Pièce illisible');
  await admin.getByRole('button', { name: `E2E lot ${tag} dépense 200`, exact: true }).click();
  await admin.locator('#unsaved-discard').click();
  await expect(admin.locator('#list-detail-title')).toHaveText(`E2E lot ${tag} dépense 200`);
  await admin.keyboard.press('Escape');

  await admin.getByRole('checkbox', { name: 'Tout sélectionner sur cette page' }).check();
  await admin.getByRole('button', { name: 'Valider', exact: true }).click();
  await expect(toast).toContainText('2 dépenses validées.');
  await expect(admin.getByRole('row').filter({ hasText: 'Validée' })).toHaveCount(2);

  // Exports : les lignes filtrées dans les deux formats, puis leur trace au journal, sans le texte recherché.
  for (const [name, extension] of [
    ['Excel (.xlsx)', 'xlsx'],
    ['PDF à imprimer', 'pdf'],
  ]) {
    await admin.getByRole('button', { name: 'Exporter' }).click();
    await expect(admin.locator('[data-list-export-note]')).toHaveText('3 lignes, filtres compris');
    const download = admin.waitForEvent('download');
    await admin.getByRole('button', { name }).click();
    expect((await download).suggestedFilename()).toMatch(
      new RegExp(`^caisse-\\d{4}-\\d\\d-\\d\\d\\.${extension}$`),
    );
  }
  await admin.goto('/admin/activity');
  await expect(admin.getByText('Excel · 3 opérations').first()).toBeVisible();
  await expect(admin.getByText('PDF · 3 opérations').first()).toBeVisible();
  expect(seeded).toBe(15);
  await admin.context().close();
});

test('un éditeur n’entre pas dans la caisse ; un trésorier n’entre pas dans les contenus', async ({
  page,
  browser,
  request,
}) => {
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/cash');
  await expect(page).toHaveURL(/\/admin\/$/);
  await expect(page.getByRole('alert')).toContainText(
    'Accès réservé au trésorier et aux administrateurs',
  );

  const treasurer = await newSession(browser, 'TREASURER');
  await treasurer.goto('/admin/news');
  await expect(treasurer).toHaveURL(/\/admin\/$/);
  await expect(treasurer.getByRole('alert')).toContainText(
    'Accès réservé aux éditeurs et aux administrateurs',
  );
  await treasurer.context().close();
});

test('un don garde le choix du donateur, et la saisie s’enchaîne (SPEC 013.4)', async ({
  page,
  request,
}) => {
  const id = randomUUID().slice(0, 6);
  const cash = `E2E Dons ${id}`;
  await signIn(page, request, 'TREASURER');
  await page.goto('/admin/cash');
  await createCashAccount(page, cash, 'CASH', '0');
  await openNew(page, 'Recette');

  await page.getByLabel('Montant').fill('10000');
  await page.getByRole('radio', { name: new RegExp(cash) }).click();
  await page.getByLabel('Catégorie').selectOption({ label: 'Don' });
  await page.getByLabel('Libellé').fill(`E2E don ${id}`);
  const anonymous = page.getByRole('switch', { name: 'Don anonyme' });
  const named = page.getByRole('switch', { name: 'Nom cité dans le bilan public' });
  await expect(anonymous).not.toBeChecked();
  await expect(named).not.toBeChecked();
  await page.getByText('Don anonyme', { exact: true }).click();
  await expect(anonymous).toBeChecked();
  await expect(page.locator('#transaction-payee')).toHaveCount(0);
  await expect(page.locator('#account-effect')).toContainText(/10\s000/);
  await verifyAccessibility(page, 'nouvelle recette');
  await expectNoHorizontalScroll(page, 'nouvelle recette');
  await page.getByRole('button', { name: 'Enregistrer et saisir une autre' }).click();
  await expect(page.getByText('Enregistrée, saisissez la suivante')).toBeVisible();

  await page.getByLabel('Montant').fill('500');
  await page.getByLabel('Catégorie').selectOption({ label: 'Don' });
  await page.getByLabel('Libellé').fill(`E2E don cité ${id}`);
  await page.getByText('Nom cité dans le bilan public', { exact: true }).click();
  await expect(named).toBeChecked();
  await expect(page.locator('#transaction-blocker')).toContainText('Indiquez le nom du donateur');
  await page.getByLabel('Donateur', { exact: true }).fill('Donateur [essai]');
  await page.getByRole('button', { name: 'Enregistrer la recette' }).click();
  await expect(page).toHaveURL(/\/admin\/cash\/[0-9a-f-]{36}$/);
  await expect(page.getByText('Peut être cité dans le bilan public')).toBeVisible();
});
