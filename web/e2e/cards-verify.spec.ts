import { Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  expectNoFrench,
  expectNoHorizontalScroll,
  follow,
  ipFake,
  readDueScale,
  resetMembers,
  restoreDueScale,
  signIn,
  verifyAccessibility,
  yearsReadLeftToRight,
} from './support';

/**
 * SPEC 021, US3 — en format mobile ET desktop : le QR code (`/v/<code>`) mène à la page de vérification dans la langue
 * du navigateur ; carte valide (nom, numéro, catégorie, fin de validité), code inconnu, carte révoquée ; page jamais
 * indexée. Pile de développement requise. Les membres « E2E … » et leurs cartes sont retirés.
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

async function admin(browser: Browser): Promise<Page> {
  const use = test.info().project.use;
  const context = await browser.newContext({ baseURL: use.baseURL, locale: 'fr-FR' });
  const page = await context.newPage();
  await signIn(page, context.request, 'ADMIN');
  await page.goto('/admin/');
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

/** Membre exonéré pour l'exercice, avec sa carte générée ; renvoie l'identifiant et le code affiché. */
async function cardFor(
  page: Page,
  name: string,
): Promise<{ id: string; code: string; phone: string }> {
  expect((await setScale(page)).status).toBeLessThan(300);
  const phone = '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0');
  const member = await api(page, 'POST', '/api/admin/members', {
    name,
    phone,
    joinedOn: new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10),
    category: 'ACTIVE_MEMBER',
    exemption: { reason: 'Décision du bureau' },
  });
  expect(member.status).toBe(201);
  const card = await api(page, 'POST', `/api/admin/members/${member.body.id}/cards`);
  expect(card.status).toBe(201);
  return { id: card.body.id as string, code: card.body.verificationCode as string, phone };
}

test('le QR code ouvre la vérification ; valide, inconnue puis révoquée ; FR et AR', async ({
  browser,
  page,
  request,
}) => {
  const suffix = randomUUID().slice(0, 6);
  const office = await admin(browser);
  const { id, code, phone } = await cardFor(office, `E2E Vérif ${suffix}`);
  const compact = code.replace(/-/g, '');
  // La vérification publique est limitée par minute et par adresse : une adresse par parcours.
  const visitorHeaders = { 'X-Forwarded-For': ipFake() };
  await page.context().setExtraHTTPHeaders(visitorHeaders);

  // Adresse du QR code : redirection vers la langue du navigateur, sans cache ni indexation.
  const short = await request.get(`${SITE_URL}/v/${compact}`, {
    maxRedirects: 0,
    headers: { 'Accept-Language': 'ar,fr;q=0.5' },
  });
  expect(short.status()).toBe(302);
  expect(short.headers()['location']).toBe(`/ar/verifier/${compact}`);
  expect(short.headers()['x-robots-tag']).toBe('noindex');

  await page.goto(`${SITE_URL}/v/${compact}`);
  await expect(page).toHaveURL(new RegExp(`/fr/verifier/${compact}$`));
  await expect(page.locator('#verify-status')).toContainText('Carte valide');
  await expect(page.locator('#verify-card')).toContainText(`E2E Vérif ${suffix}`);
  await expect(page.locator('#verify-card')).toContainText('31 août');
  await verifyAccessibility(page);
  await expectNoHorizontalScroll(page);

  const rendered = await request.get(`${SITE_URL}/fr/verifier/${compact}`, {
    headers: visitorHeaders,
  });
  expect(rendered.headers()['cache-control']).toBe('no-store');
  expect(rendered.headers()['x-robots-tag']).toBe('noindex');
  // Le téléphone du membre ne fuit pas (le mot « téléphone » et le numéro public du club, eux, sont attendus).
  const html = await rendered.text();
  expect(html).not.toContain(phone);
  expect(html).not.toContain(`${phone.slice(0, 2)} ${phone.slice(2, 4)} ${phone.slice(4, 6)}`);

  // SPEC 008.1 : la même carte dans l'autre langue, sans ressaisir le code, avec et sans JavaScript.
  const link = page.locator('cjd-language-switch a').first();
  await follow(link, true);
  await expect(page).toHaveURL(`${SITE_URL}/ar/verifier/${compact}`);
  await expect(page.locator('#verify-status')).toContainText('بطاقة صالحة');
  await expect(page.locator('#verify-card')).toContainText(`E2E Vérif ${suffix}`);

  // En arabe : statut arabe puis français, nom tel qu'imprimé, exercice non inversé, aucun autre français.
  await expect(page.locator('#verify-status [lang="fr"]')).toHaveText('Carte valide');
  expect(await yearsReadLeftToRight(page.locator('#verify-status'))).toBe(true);
  // Le statut français reste sous le titre arabe, du même côté (planche), et non au bord opposé.
  const [title, french] = await Promise.all(
    ['بطاقة صالحة', 'Carte valide'].map((text) =>
      page.locator('#verify-status').getByText(text, { exact: true }).boundingBox(),
    ),
  );
  expect(Math.abs(title!.x + title!.width - french!.x - french!.width)).toBeLessThanOrEqual(2);
  const wide = (test.info().project.use.viewport?.width ?? 0) >= 1024;
  await expect(page.getByRole('heading', { name: 'كيف تتحقق من بطاقة' })).toBeVisible({
    visible: wide,
  });
  await expectNoFrench(page, [`E2E Vérif ${suffix}`, code, 'CJD', 'QR']);
  await verifyAccessibility(page);
  await expectNoHorizontalScroll(page);
  await follow(link, true);
  await expect(page).toHaveURL(`${SITE_URL}/fr/verifier/${compact}`);

  const plain = await browser.newContext({
    viewport: test.info().project.use.viewport,
    javaScriptEnabled: false,
    extraHTTPHeaders: visitorHeaders,
  });
  const visitor = await plain.newPage();
  await visitor.goto(`${SITE_URL}/fr/verifier/${compact}`);
  await follow(visitor.locator('cjd-language-switch a').first(), false);
  await expect(visitor).toHaveURL(`${SITE_URL}/ar/verifier/${compact}`);
  await expect(visitor.locator('#verify-status')).toContainText('بطاقة صالحة');
  await expect(visitor.locator('#verify-card')).toContainText(`E2E Vérif ${suffix}`);
  await plain.close();

  // Saisie d'un code inconnu, en minuscules avec tirets.
  await page.locator('#verify-code').fill('zzzz-zzzz-zzzz');
  await page.getByRole('button', { name: 'Vérifier', exact: true }).click();
  await expect(page.locator('#verify-status')).toContainText('Carte introuvable');
  await expect(page.locator('#verify-card')).toHaveCount(0);

  // Carte révoquée : statut seul, en arabe.
  expect(
    (await api(office, 'POST', `/api/admin/cards/${id}/revoke`, { reason: 'LOST' })).status,
  ).toBe(200);
  await page.goto(`${SITE_URL}/ar/verifier/${compact}`);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#verify-status')).toContainText('بطاقة ملغاة');
  await expect(page.locator('#verify-card')).toHaveCount(0);
  await verifyAccessibility(page);
  await expectNoHorizontalScroll(page);
});
