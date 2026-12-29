import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  cleanAccounts,
  expectNoHorizontalScroll,
  readDueScale,
  resetMembers,
  restoreDueScale,
  signIn,
  slowDown,
  verifyAccessibility,
} from './support';

/**
 * SPEC 022, US3 — Barème par catégorie, en format mobile ET desktop : fixer, changer, corriger une erreur ; le trésorier
 * voit les montants sans pouvoir les modifier. Les parcours utilisent l'exercice courant ; son barème est restauré.
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
let savedScale: string | null = null;

test.beforeAll(() => {
  savedScale = readDueScale(YEAR);
  restoreDueScale(YEAR, null);
});

test.afterAll(() => {
  restoreDueScale(YEAR, savedScale);
  resetMembers();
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

async function save(page: Page): Promise<void> {
  await page.locator('#scale-save, #scale-save-mobile').locator('visible=true').click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Barème enregistré pour les périodes' }),
  ).toBeVisible();
}

test('fixer, changer puis corriger un montant', async ({ browser }) => {
  const admin = await newSession(browser, 'ADMIN');
  const name = `E2E Barème ${randomUUID().slice(0, 6)}`;
  const created = await admin.evaluate(
    async ({ name, joinedOn, phone }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch('/api/admin/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: JSON.stringify({ name, phone, joinedOn, category: 'ACTIVE_MEMBER' }),
      });
      return response.status;
    },
    {
      name,
      joinedOn: `${YEAR}-09-01`,
      phone: '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0'),
    },
  );
  expect(created).toBe(201);

  await admin.goto('/admin/dues');
  await admin.locator('#dues-scale, #dues-scale-mobile').locator('visible=true').click();
  await expect(admin.getByRole('heading', { level: 1 })).toHaveText('Barème des cotisations');
  await expect(admin.getByText('[À CONFIRMER]')).toHaveCount(4);
  await verifyAccessibility(admin, 'Barème');
  await expectNoHorizontalScroll(admin, 'Barème');

  await admin.getByLabel('Membre actif', { exact: true }).fill('5000');
  await admin.getByLabel('Étudiant·e', { exact: true }).fill('200');
  await save(admin);
  await expect(admin.getByText('[À CONFIRMER]')).toHaveCount(2);

  // Correction : aperçu, puis confirmation avec un motif.
  await admin.locator('#scale-correct').click();
  const dialog = admin.locator('#correction-dialog');
  await dialog.getByLabel('Catégorie').selectOption('ACTIVE_MEMBER');
  await dialog.getByLabel('Bon montant par mois (MRU)').fill('500');
  await dialog.locator('#correction-submit').click();
  await expect(dialog.locator('#correction-reason-error')).toBeVisible();
  await dialog.getByLabel('Motif').fill('Un zéro de trop');
  await dialog.locator('#correction-submit').click();
  await expect(dialog.locator('#correction-preview')).toBeVisible();
  await verifyAccessibility(admin, 'Corriger une erreur');
  await dialog.locator('#correction-submit').click();
  await expect(admin.getByRole('status').filter({ hasText: 'Montant corrigé.' })).toBeVisible();
  await expect(admin.getByLabel('Membre actif', { exact: true })).toHaveValue('500');

  // Changement ordinaire.
  await admin.getByLabel('Étudiant·e', { exact: true }).fill('250');
  await save(admin);
  await admin.context().close();
});

test('connexion lente : aucun montant tapé n’est effacé (SPEC 029, US1)', async ({ browser }) => {
  const admin = await newSession(browser, 'ADMIN');
  const student = admin.getByLabel('Étudiant·e', { exact: true });
  const loading = admin.getByText('Chargement du barème…');
  await admin.goto('/admin/dues/scale');
  await student.fill('300');
  await save(admin);

  // Pendant le chargement : rien ne s'écrit (US1.1). Ensuite, la saisie reste (US1.2).
  await slowDown(admin, /\/api\/admin\/dues\/scales\//, 1_500);
  await admin.reload();
  await expect(loading).toBeVisible();
  await student.click();
  await admin.keyboard.type('999');
  await expect(student).toHaveValue('');
  await expect(student).toHaveValue('300');
  await expect(loading).toBeHidden();
  await student.fill('310');

  // Pendant l'enregistrement : rien ne s'écrit, la position au clavier est gardée (US1.3).
  await student.press('Enter');
  await admin.keyboard.type('999');
  await expect(student).toHaveValue('310');
  await expect(
    admin.getByRole('status').filter({ hasText: 'Barème enregistré pour les périodes' }),
  ).toBeVisible();
  await expect(student).toHaveValue('310');
  await expect(student).toBeFocused();
  await admin.context().close();
});

test('connexion lente : la zone d’annonce est affichée vide avant son texte (SPEC 029, FR-002)', async ({
  browser,
}) => {
  const admin = await newSession(browser, 'ADMIN');
  await slowDown(admin, /\/api\/admin\/dues\/scales\//, 1_500);
  // Contenu de la zone à chaque image : un texte arrivé en même temps qu'elle risque de ne pas être lu.
  await admin.addInitScript(() => {
    const shown: string[] = [];
    Object.assign(window, { shown });
    const read = () => {
      const zone = document.querySelector('#scale-form [role=status]');
      const text = zone?.textContent?.trim();
      if (text !== undefined && shown.at(-1) !== text) shown.push(text);
      requestAnimationFrame(read);
    };
    read();
  });
  await admin.goto('/admin/dues/scale');
  await expect
    .poll(() => admin.evaluate(() => (window as unknown as { shown: string[] }).shown.slice(0, 2)))
    .toEqual(['', 'Chargement du barème…']);
  await admin.context().close();
});

test('le trésorier voit le barème sans pouvoir le modifier', async ({ browser }) => {
  const treasurer = await newSession(browser, 'TREASURER');
  await treasurer.goto('/admin/dues');
  await expect(
    treasurer
      .getByText(/Barème :|Encaissé sur l’attendu/)
      .locator('visible=true')
      .first(),
  ).toBeVisible();
  await expect(treasurer.locator('#dues-scale, #dues-scale-mobile')).toHaveCount(0);
  await treasurer.goto('/admin/dues/scale');
  await expect(treasurer).not.toHaveURL(/dues\/scale/);
  await treasurer.context().close();
});
