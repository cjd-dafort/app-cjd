import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readDueScale, resetMembers, restoreDueScale, signIn } from './support';

/**
 * SPEC 021, US2 — « Envoyer sur WhatsApp » : au téléphone (390 px), partage natif simulé avec l'image et le message ;
 * sur ordinateur (1440 px), image téléchargée et WhatsApp ouvert (adresse wa.me interceptée). Planche A4 téléchargée.
 * Pile de développement requise. Les membres « E2E … » et leurs cartes sont retirés.
 */
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
let savedScale: string | null = null;

test.beforeAll(() => {
  savedScale = readDueScale(YEAR);
});

test.afterAll(() => {
  restoreDueScale(YEAR, savedScale);
  resetMembers();
});

async function treasurer(browser: Browser): Promise<Page> {
  const use = test.info().project.use;
  const context = await browser.newContext({
    baseURL: use.baseURL,
    viewport: use.viewport,
    isMobile: use.isMobile,
    hasTouch: use.hasTouch,
    locale: 'fr-FR',
  });
  // Partage natif simulé au téléphone : on garde ce qui est partagé pour le vérifier.
  if (use.isMobile) {
    await context.addInitScript(() => {
      const shared: unknown[] = [];
      Object.assign(window, { __shared: shared });
      Object.assign(navigator, {
        canShare: () => true,
        share: async (data: { files: File[]; text: string }) => {
          shared.push({ name: data.files[0]?.name, text: data.text });
        },
      });
    });
  }
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
  const page = await context.newPage();
  await signIn(page, context.request, 'ADMIN');
  return page;
}

async function api(page: Page, method: string, path: string, body?: unknown) {
  return page.evaluate(
    async ({ method, path, body }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await response.text();
      return { status: response.status, body: text ? JSON.parse(text) : null };
    },
    { method, path, body },
  );
}

/** Barème de l'exercice à 500 MRU ; si un barème existe déjà, sa version est requise (verrou optimiste). */
async function setScale(page: Page) {
  const current = await api(page, 'GET', `/api/admin/dues/scales/${YEAR}`);
  return api(page, 'PUT', `/api/admin/dues/scales/${YEAR}`, {
    amounts: { STUDENT: 500, ACTIVE_MEMBER: 500, BOARD: 500, SUPPORTER: 500 },
    version: current.body.version,
  });
}

test('envoyer la carte sur WhatsApp et imprimer une planche', async ({ browser }) => {
  const page = await treasurer(browser);
  await page.goto('/admin/');
  expect((await setScale(page)).status).toBeLessThan(300);
  const member = await api(page, 'POST', '/api/admin/members', {
    name: `E2E Envoi ${randomUUID().slice(0, 6)}`,
    phone: '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0'),
    joinedOn: new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10),
    category: 'ACTIVE_MEMBER',
    exemption: { reason: 'Décision du bureau' },
  });
  const id = member.body.id as string;
  expect((await api(page, 'POST', `/api/admin/members/${id}/cards`)).status).toBe(201);

  await page.goto(`/admin/cards/${id}`);
  await page.locator('#card-share-ar').click();
  if (test.info().project.use.isMobile) {
    await page.locator('#card-whatsapp').click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared))
      .toEqual([
        expect.objectContaining({ name: expect.stringMatching(/^carte-CJD-\d{4}\.png$/) }),
      ]);
  } else {
    const [download, popup] = await Promise.all([
      page.waitForEvent('download'),
      page.context().waitForEvent('page'),
      page.locator('#card-whatsapp').click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^carte-CJD-\d{4}\.png$/);
    await expect.poll(() => popup.url()).toMatch(/^https:\/\/wa\.me\/222\d{8}\?text=/);
  }

  // Planche A4 : au téléphone, toutes les cartes actives ; sur ordinateur, les cartes cochées.
  await page.goto('/admin/cards');
  const mobile = test.info().project.use.isMobile;
  if (!mobile) {
    await page.getByRole('searchbox', { name: 'Rechercher' }).fill(member.body.name);
    await page
      .getByRole('checkbox', { name: new RegExp(`Sélectionner ${member.body.name}`) })
      .check();
  }
  const [sheet] = await Promise.all([
    page.waitForEvent('download'),
    mobile
      ? page.locator('#cards-sheet-mobile').click()
      : page
          .getByRole('group', { name: 'Sélection' })
          .getByRole('button', { name: 'Planche A4' })
          .click(),
  ]);
  expect(sheet.suggestedFilename()).toMatch(/\.pdf$/);
});
