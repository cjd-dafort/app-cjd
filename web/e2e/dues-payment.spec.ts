import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  WIDTHS,
  cleanAccounts,
  expectNoHorizontalScroll,
  readDueScale,
  resetCash,
  resetMembers,
  restoreDueScale,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 022, US2 — Encaisser un ou plusieurs mois, en format mobile ET desktop : deux mois dus, avance, partiel,
 * dépassement refusé, mois d'un exercice passé, reçu PDF, double validation dans deux onglets. Les barèmes des deux
 * exercices sont restaurés ; les membres « E2E … » passent « Anciens ».
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
const saved = new Map<number, string | null>();

test.beforeAll(() => {
  for (const year of [YEAR, YEAR - 1]) {
    saved.set(year, readDueScale(year));
    restoreDueScale(year, '500;0;ACTIVE_MEMBER=500');
  }
});

test.afterAll(() => {
  for (const [year, scale] of saved) restoreDueScale(year, scale);
  resetMembers();
  resetCash();
  cleanAccounts();
});

async function newSession(browser: Browser): Promise<Page> {
  const use = test.info().project.use;
  const context = await browser.newContext({
    baseURL: use.baseURL,
    viewport: use.viewport,
    isMobile: use.isMobile,
    hasTouch: use.hasTouch,
    locale: 'fr-FR',
  });
  // Sur ordinateur, « Encaisser » ouvre WhatsApp : aucun appel ne sort du poste.
  await context.route(/wa\.me|whatsapp\.com/, (route) => route.abort());
  const page = await context.newPage();
  await signIn(page, context.request, 'TREASURER');
  return page;
}

async function post(page: Page, url: string, body: object): Promise<{ id: string }> {
  const result = await page.evaluate(
    async ({ url, body }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: JSON.stringify(body),
      });
      return { status: response.status, json: await response.json() };
    },
    { url, body },
  );
  expect(result.status, JSON.stringify(result.json)).toBe(201);
  return result.json;
}

/** Membre inscrit depuis deux ans (tous les mois le concernent) et compte de trésorerie. */
async function setup(page: Page): Promise<{ member: string; name: string; account: string }> {
  const suffix = randomUUID().slice(0, 6);
  const name = `E2E Encaisser ${suffix}`;
  const account = `E2E Espèces ${suffix}`;
  const { id } = await post(page, '/api/admin/members', {
    name,
    phone: '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0'),
    joinedOn: `${YEAR - 2}-09-01`,
    category: 'ACTIVE_MEMBER',
  });
  await post(page, '/api/admin/cashbook/accounts', {
    name: account,
    type: 'CASH',
    openingBalance: 0,
  });
  return { member: id, name, account };
}

const month = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`\\(${name}\\)`) });
const submit = (page: Page) =>
  page.locator('#payment-save, #payment-save-mobile').locator('visible=true').click();

test('deux mois, partiel, dépassement et reçu', async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await newSession(browser);
  const { name, account } = await setup(page);

  // SC-002 : du suivi à la confirmation en moins d'une minute.
  await page.goto('/admin/dues');
  const started = Date.now();
  await page.locator('#dues-pay, #dues-pay-mobile').locator('visible=true').click();
  await page.locator('#payment-search').fill(name);
  await page.getByText(name).locator('visible=true').first().click();
  await expect(month(page, 'septembre')).toHaveAttribute('aria-pressed', 'true');
  // Les mois dus sont cochés : seuls septembre et octobre sont payés ici.
  for (const other of ['novembre', 'décembre', 'janvier', 'février', 'mars', 'avril', 'mai']) {
    const button = month(page, other);
    if ((await button.getAttribute('aria-pressed')) === 'true') await button.click();
  }
  await expect(page.locator('#payment-amount')).toHaveValue(/^1\s000$/);
  await page.getByRole('radio', { name: account }).click();
  await verifyAccessibility(page, 'Encaisser une cotisation');

  // Dépassement refusé, partiel annoncé, sans quitter l'écran.
  await page.locator('#payment-amount').fill('1200');
  await expect(page.getByText(/Le montant dépasse le dû/)).toBeVisible();
  await page.locator('#payment-amount').fill('700');
  await expect(page.locator('#payment-partial')).toContainText(
    (page.viewportSize()?.width ?? 0) >= 1024 ? 'il restera' : 'octobre sera « Partiel »',
  );
  await page.locator('#payment-amount').fill('1000');
  await submit(page);
  await expect(page.getByText('Cotisation encaissée', { exact: true })).toBeVisible();
  expect(Date.now() - started).toBeLessThan(60_000);
  await expect(page.locator('#receipt-number')).toHaveText(/N° CJD-\d{4}-\d{4}/);
  await verifyAccessibility(page, 'Cotisation encaissée');
  await expectNoHorizontalScroll(page, 'Cotisation encaissée');

  // Reçu PDF lu avec la session.
  const href = await page.locator('#receipt-pdf').getAttribute('href');
  const pdf = await page.context().request.get(href!);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()['content-type']).toBe('application/pdf');
  expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF');

  // Autre encaissement : les mois payés ne se choisissent plus.
  await page.locator('#receipt-another').click();
  await page.locator('#payment-search').fill(name);
  await page.getByText(name).locator('visible=true').first().click();
  await expect(month(page, 'septembre')).toBeDisabled();
});

test('mois d’un exercice passé et balayage des largeurs', async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await newSession(browser);
  const { member, name, account } = await setup(page);
  await page.goto(`/admin/dues/pay?member=${member}&year=${YEAR - 1}`);
  await expect(page.locator('#payment-year')).toHaveValue(String(YEAR - 1));
  await expect(month(page, 'août')).toHaveAttribute('aria-pressed', 'true');

  const viewport = page.viewportSize()!;
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoHorizontalScroll(page, `Encaisser @ ${width}px`);
    // La recherche reste dans sa carte (elle passait sous le récapitulatif à 1024 px).
    const edges = await page.evaluate(() => {
      const field = document.querySelector('#payment-search')!.parentElement!;
      return [
        field.getBoundingClientRect().right,
        field.closest('section')!.getBoundingClientRect().right,
      ];
    });
    expect(edges[0], `recherche @ ${width}px`).toBeLessThanOrEqual(edges[1]);
    for (const box of await page
      .locator('[id^="month-"]')
      .evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON()))) {
      expect(Math.min(box.width, box.height), `cible du mois @ ${width}px`).toBeGreaterThanOrEqual(
        44,
      );
    }
  }
  await page.setViewportSize(viewport);

  // Seul août reste coché.
  for (let i = 0; i < 11; i++) await page.locator(`#month-${i}`).click();
  await expect(page.locator('#payment-amount')).toHaveValue('500');
  await page.getByRole('radio', { name: account }).click();
  await submit(page);
  await expect(
    page.getByText(new RegExp(`encaissés pour ${name}|${name} · Août ${YEAR}`)),
  ).toBeVisible();

  // La fiche retrouve le reçu et les mois couverts.
  await page.goto(`/admin/members/${member}`);
  await expect(page.getByRole('link', { name: /^Reçu CJD-/ })).toBeVisible();
  await expect(page.getByText(`Exercice ${YEAR - 1}-${YEAR}`)).toBeVisible();
});

test('double validation dans deux onglets : une seule recette', async ({ browser }) => {
  const page = await newSession(browser);
  const { member, account } = await setup(page);
  const other = await page.context().newPage();
  for (const tab of [page, other]) {
    await tab.goto(`/admin/dues/pay?member=${member}`);
    await tab.getByRole('radio', { name: account }).click();
  }
  await submit(page);
  await expect(page.getByText('Cotisation encaissée', { exact: true })).toBeVisible();
  await submit(other);
  await expect(other.locator('#payment-error')).toBeVisible();
  await expect(month(other, 'septembre')).toBeDisabled();
  await other.goto(`/admin/members/${member}`);
  await expect(other.getByRole('link', { name: 'Voir en caisse' })).toHaveCount(1);
});

test('paiement d’avance', async ({ browser }) => {
  const page = await newSession(browser);
  const { member, account } = await setup(page);
  await page.goto(`/admin/dues/pay?member=${member}`);
  await expect(page.locator('#month-0')).toBeVisible();
  // Tous les mois de l'exercice, échus ou à venir.
  for (let i = 0; i < 12; i++) {
    const button = page.locator(`#month-${i}`);
    if ((await button.getAttribute('aria-pressed')) === 'false') await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(page.locator('#payment-amount')).toHaveValue(/^6\s000$/);
  await page.getByRole('radio', { name: account }).click();
  await submit(page);
  await expect(page.getByText(/(Payé jusqu’à|jusqu’en) août/)).toBeVisible();
});
