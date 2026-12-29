import { APIRequestContext, Browser, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  cancelTransactions,
  cleanAccounts,
  expectNoFrench,
  expectNoHorizontalScroll,
  follow,
  instantTransparency,
  resetCash,
  restoreTransparency,
  signIn,
  verifyAccessibility,
  yearsReadLeftToRight,
} from './support';

/**
 * SPEC 015 (US6) et 015.2 — Synthèse publique de transparence, en format mobile ET desktop : l'administrateur prépare la synthèse
 * de l'exercice, l'aperçoit, la publie en français ; la section apparaît sur /fr (et dans la navigation et le plan du
 * site), pas sur /ar ; il complète l'arabe et republie ; la section apparaît en arabe, de droite à gauche ; il dépublie,
 * tout disparaît. Le HTML rendu par le serveur ne contient aucune donnée nominative ni libellé d'opération (SC-003).
 * Les synthèses existantes de la base de développement sont restaurées à la fin.
 */
const today = new Date();
const CURRENT = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
/** Dernier exercice clôturé : le seul publiable avec les précédents (SPEC 015.2). */
const YEAR = CURRENT - 1;
const CLOSED_DAY = `${CURRENT}-08-31`;
let saved = '[]';

test.beforeAll(() => {
  saved = instantTransparency();
});

test.afterAll(() => {
  restoreTransparency(saved);
  resetCash();
  cleanAccounts();
});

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
      return { status: response.status, json: text ? JSON.parse(text) : null };
    },
    { method, path, body },
  );
}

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

/** HTML rendu par le serveur, sans exécuter de script. */
async function serverHtml(
  request: APIRequestContext,
  path: string,
): Promise<{ status: number; html: string }> {
  const response = await request.get(`${SITE_URL}${path}`);
  return { status: response.status(), html: await response.text() };
}

/** Publie après confirmation. */
async function publish(page: Page): Promise<void> {
  await page.locator('#transparency-publish').click();
  await page.locator('#transparency-confirm-publish').click();
}

test('préparer, prévisualiser, publier en FR, compléter l’arabe, republier, dépublier', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const admin = await newSession(browser, 'ADMIN');
  const wide = (test.info().project.use.viewport?.width ?? 0) >= 1024;

  // Une recette au libellé reconnaissable : elle ne doit jamais apparaître sur le site.
  const secret = `E2E Libellé secret ${randomUUID().slice(0, 8)}`;
  const account = await api(admin, 'POST', '/api/admin/cashbook/accounts', {
    name: `E2E Caisse ${randomUUID().slice(0, 6)}`,
    type: 'CASH',
    openingBalance: 0,
  });
  expect(account.status).toBe(201);
  const income = await api(admin, 'POST', '/api/admin/cashbook/transactions', {
    type: 'INCOME',
    date: CLOSED_DAY,
    amount: 12345,
    accountId: account.json.id,
    categoryId: '00000000-0000-7013-8000-000000000001',
    label: secret,
  });
  expect(income.status).toBe(201);
  // Une dépense validée : sans elle, la part « directe » n'est pas affichée. La validation revient à un autre compte.
  const categories = (await api(admin, 'GET', '/api/admin/cashbook/categories')).json as {
    id: string;
    direction: string;
  }[];
  // Une dépense exige un justificatif : une image d'un pixel suffit ici.
  const receiptId = await admin.evaluate(async () => {
    const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const image = await new Promise<Blob>((done) =>
      canvas.toBlob((blob) => done(blob!), 'image/png'),
    );
    const form = new FormData();
    form.append('file', image, 'recu.png');
    const response = await fetch('/api/admin/cashbook/receipts', {
      method: 'POST',
      headers: { 'X-XSRF-TOKEN': xsrf },
      body: form,
    });
    return ((await response.json()) as { id: string }).id;
  });
  const expense = await api(admin, 'POST', '/api/admin/cashbook/transactions', {
    type: 'EXPENSE',
    date: CLOSED_DAY,
    // Au-dessus du seuil de validation (5 000 MRU) : un autre compte doit la valider.
    amount: 6000,
    accountId: account.json.id,
    categoryId: categories.find((c) => c.direction === 'EXPENSE')!.id,
    label: `${secret} dépense`,
    label: `${secret} dépense`,
    payee: 'Librairie [essai]',
    receiptId,
    confirmedWarnings: ['DUPLICATE', 'NEGATIVE_BALANCE'],
  });
  expect(expense.status).toBe(201);
  const validator = await newSession(browser, 'ADMIN');
  const validation = await api(
    validator,
    'POST',
    `/api/admin/cashbook/transactions/${expense.json.id}/validate`,
    {
      version: expense.json.version,
      confirmedWarnings: ['NEGATIVE_BALANCE'],
    },
  );
  expect(validation.status).toBe(200);
  await validator.context().close();
  // Point de départ connu : aucune synthèse publiée, tous exercices confondus (restaurées en fin de parcours).
  await api(admin, 'GET', `/api/admin/transparency/${YEAR}`);
  for (const status of (await api(admin, 'GET', '/api/admin/transparency')).json) {
    if (status.publishedAt) {
      const editor = await api(admin, 'GET', `/api/admin/transparency/${status.year}`);
      const done = await api(admin, 'POST', `/api/admin/transparency/${status.year}/unpublish`, {
        version: editor.json.draft.version,
      });
      expect(done.status).toBe(200);
    }
  }

  // Ouverture depuis Rapports, puis choix de l'exercice clôturé (US1-1, US1-2).
  await admin.goto(`/admin/reports/transparency/${CURRENT}`);
  await expect(admin.locator('#transparency-publish')).toBeDisabled();
  await admin.locator('#transparency-year').selectOption(String(YEAR));
  await expect(admin).toHaveURL(new RegExp(`/admin/reports/transparency/${YEAR}$`));
  await expect(admin.locator('#transparency-publish')).toBeEnabled();
  await expect(admin.locator('#transparency-state')).toContainText('Aucune version en ligne');
  await verifyAccessibility(admin, 'Publier la transparence');
  await expectNoHorizontalScroll(admin, 'Publier la transparence');
  // FR-011 : sur ordinateur, la page tient dans l'écran, quel que soit l'onglet.
  if (wide) {
    const initial = admin.viewportSize()!;
    for (const size of [
      { width: 1180, height: 760 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ]) {
      await admin.setViewportSize(size);
      for (const tab of ['texts', 'expenses', 'publication']) {
        await admin.locator(`#transparency-tab-${tab}`).click();
        const overflow = await admin.evaluate(
          () => document.scrollingElement!.scrollHeight - window.innerHeight,
        );
        expect(overflow, `${tab} @ ${size.width} × ${size.height}`).toBeLessThanOrEqual(0);
      }
    }
    await admin.setViewportSize(initial);
  }

  // Aperçu : la page du site s'ouvre avec le bandeau.
  const popup = admin.waitForEvent('popup');
  await admin.locator('#transparency-preview').click();
  const preview = await popup;
  await expect(preview.locator('#banner-preview')).toContainText('Aperçu — non publié');
  await expect(preview.locator('#transparency-title')).toBeVisible();
  await preview.close();

  // Publication en français seulement (arabe incomplet).
  await admin.locator('#transparency-publish').click();
  await expect(admin.locator('#transparency-french-only')).toBeVisible();
  await verifyAccessibility(admin, 'Confirmation de publication');
  // US1-4 : « Retour » ne publie rien.
  await admin.locator('#transparency-confirm-cancel').click();
  await expect(admin.locator('#transparency-publish')).toBeFocused();
  expect((await serverHtml(request, '/fr')).html).not.toContain('id="transparency"');

  // US1-7 : une recette ajoutée pendant la confirmation annule la publication et montre les nouveaux chiffres.
  await admin.locator('#transparency-publish').click();
  await expect(admin.locator('#transparency-confirm-publish')).toBeVisible();
  const late = await api(admin, 'POST', '/api/admin/cashbook/transactions', {
    type: 'INCOME',
    date: CLOSED_DAY,
    amount: 23,
    accountId: account.json.id,
    categoryId: '00000000-0000-7013-8000-000000000001',
    label: `${secret} tardive`,
  });
  expect(late.status).toBe(201);
  await admin.locator('#transparency-confirm-publish').click();
  await expect(admin.getByText('Les chiffres ont changé depuis l’affichage')).toBeVisible();
  expect((await serverHtml(request, '/fr')).html).not.toContain('id="transparency"');

  await publish(admin);
  await expect(admin.locator('#transparency-message')).toContainText('publié en français.');
  let fr = await serverHtml(request, '/fr');
  expect(fr.html).toContain('id="transparency"');
  expect(fr.html).toContain('href="/fr#transparency"');
  expect((await serverHtml(request, '/ar')).html).not.toContain('id="transparency"');
  expect((await serverHtml(request, '/ar/transparence')).status).toBe(404);
  const sitemap = async () => (await request.get(`${SITE_URL}/api/public/sitemap.xml`)).text();
  expect(await sitemap()).toContain('/fr/transparence');
  expect(await sitemap()).not.toContain('/ar/transparence');

  const site = await admin.context().newPage();
  await site.goto(`${SITE_URL}/fr#transparency`);
  await expect(site.locator('#transparency-direct')).toBeVisible();
  await verifyAccessibility(site, 'Section Transparence (FR)');
  await expectNoHorizontalScroll(site, 'Section Transparence (FR)');
  // SPEC 008.1 : publiée en français seul, le sélecteur mène à l'accueil arabe.
  const switchLink = site.locator('cjd-language-switch a').first();
  // Visiteur à part : l'accueil arabe sans synthèse ne doit pas rester dans le cache du navigateur du parcours.
  const early = await browser.newContext({ viewport: test.info().project.use.viewport });
  const first = await early.newPage();
  await first.goto(`${SITE_URL}/fr/transparence`);
  await first.locator('cjd-language-switch a').first().click();
  await expect(first).toHaveURL(`${SITE_URL}/ar`);
  await early.close();

  // Complétion de l'arabe, puis republication.
  const part = (name: 'texts' | 'expenses') =>
    admin.locator(wide ? `#transparency-tab-${name}` : `#transparency-open-${name}`).click();
  await part('texts');
  for (const [key, value] of [
    ['intro', 'حصيلة السنة {exercice}.'],
    ['directShare', 'من النفقات ذهبت مباشرة إلى التلاميذ.'],
    ['remaining', 'ما زالت متاحة.'],
    ['remainingNone', 'لا يتبقى أي مبلغ.'],
  ]) {
    await admin.locator(`#transparency-ar-${key}`).fill(value);
  }
  await part('expenses');
  const groups = admin.locator('[id^="transparency-group-ar-"]');
  await expect(groups.first()).toBeVisible();
  for (let i = 0; i < (await groups.count()); i++) {
    await groups.nth(i).fill('مجموعة');
  }
  await publish(admin);
  await expect(admin.locator('#transparency-message')).toContainText('en français et en arabe');
  const ar = await serverHtml(request, '/ar');
  expect(ar.html).toContain('id="transparency"');
  await site.goto(`${SITE_URL}/ar#transparency`);
  await expect(site.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(site.locator('#transparency-title')).toContainText('أين تذهب الأموال');
  await verifyAccessibility(site, 'Section Transparence (AR)');
  await expectNoHorizontalScroll(site, 'Section Transparence (AR)');
  const page = await serverHtml(request, '/ar/transparence');
  expect(page.status).toBe(200);
  expect(await sitemap()).toContain('/ar/transparence');

  // SPEC 008.1 : même page et même section dans l'autre langue, avec et sans JavaScript.
  await expect(switchLink).toHaveAttribute('href', '/fr#transparency');
  const plain = await browser.newContext({
    viewport: test.info().project.use.viewport,
    javaScriptEnabled: false,
  });
  for (const visitor of [site, await plain.newPage()]) {
    const link = visitor.locator('cjd-language-switch a').first();
    await visitor.goto(`${SITE_URL}/fr/transparence`);
    await follow(link, visitor === site);
    await expect(visitor).toHaveURL(`${SITE_URL}/ar/transparence`);
    await expect(visitor.locator('html')).toHaveAttribute('dir', 'rtl');
    await follow(link, visitor === site);
    await expect(visitor).toHaveURL(`${SITE_URL}/fr/transparence`);
  }
  await plain.close();

  // La devise suit le nombre dans le sens de lecture, à l'écran comme à l'impression.
  const amounts = (language: 'fr' | 'ar') =>
    site.locator('#transparency ui-money').evaluateAll(
      (elements, arabic) =>
        elements.map((element) => {
          const number = element.querySelector('bdi')!.getBoundingClientRect();
          const unit = element.querySelector('span')!.getBoundingClientRect();
          return arabic ? unit.right <= number.left + 1 : number.right <= unit.left + 1;
        }),
      language === 'ar',
    );
  const inOrder = async (language: 'fr' | 'ar') => {
    const found = await amounts(language);
    expect(found.length).toBeGreaterThan(2);
    expect(found).not.toContain(false);
  };
  await inOrder('fr');
  await site.goto(`${SITE_URL}/ar/transparence`);
  await inOrder('ar');
  expect(await yearsReadLeftToRight(site.locator('#transparency'))).toBe(true);
  // « % » à droite du nombre : le pourcentage est isolé de gauche à droite.
  for (const percent of await site.locator('#transparency bdi', { hasText: '%' }).all()) {
    await expect(percent).toHaveAttribute('dir', 'ltr');
  }
  const funders = await site
    .locator('#transparency-funders li')
    .evaluateAll((items) =>
      items.map((li) => li.querySelector('img')?.alt ?? li.textContent!.trim()),
    );
  await expectNoFrench(site, [...funders, 'PDF']);
  await verifyAccessibility(site, 'Page Transparence (AR)');
  await expectNoHorizontalScroll(site, 'Page Transparence (AR)');
  await site.emulateMedia({ media: 'print' });
  await expect(site.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(site.locator('#transparency-print')).toBeHidden();
  await inOrder('ar');
  await site.emulateMedia({ media: 'screen' });

  // L'aperçu non publié survit au changement de langue.
  await admin.goto(`/admin/reports/transparency/${YEAR}`);
  const again = admin.waitForEvent('popup');
  await admin.locator('#transparency-preview').click();
  const draft = await again;
  const draftLink = draft.locator('cjd-language-switch a').first();
  await expect(draftLink).toHaveAttribute('href', /\?preview=/);
  const [from, to] = draft.url().includes('/ar/') ? ['ar', 'fr'] : ['fr', 'ar'];
  await expect(draft.locator('html')).toHaveAttribute('lang', from);
  await draftLink.click();
  await expect(draft).toHaveURL(new RegExp(`/${to}/transparence\\?preview=`));
  await expect(draft.locator('html')).toHaveAttribute('lang', to);
  await expect(draft.locator('#banner-preview')).toBeVisible();
  await draft.close();

  // Confidentialité du HTML serveur (SC-003) : ni libellé d'opération ni montant individuel.
  for (const path of ['/fr', '/ar', '/fr/transparence', '/ar/transparence']) {
    const { html } = await serverHtml(request, path);
    expect(html, path).not.toContain(secret);
    expect(html, path).not.toContain('e2e-');
  }

  // Carte de l'écran Rapports.
  await admin.goto('/admin/reports');
  await admin.locator('main select').first().selectOption(String(YEAR));
  await expect(admin.locator('#reports-transparency-pill')).toContainText('Publié');
  await expect(admin.locator('#reports-transparency-state')).toContainText(
    'en français et en arabe',
  );

  // Dépublication : la section, le lien et la page disparaissent.
  await admin.locator('#reports-transparency-edit').click();
  await admin.locator('#transparency-unpublish').click();
  await admin.locator('#transparency-confirm-unpublish').click();
  await expect(admin.getByText('Bilan retiré du site')).toBeVisible();
  fr = await serverHtml(request, '/fr');
  expect(fr.html).not.toContain('id="transparency"');
  expect(fr.html).not.toContain('href="/fr#transparency"');
  expect((await serverHtml(request, '/fr/transparence')).status).toBe(404);
  expect(await sitemap()).not.toContain('/transparence');
  await cancelTransactions(admin, 'E2E Libellé secret');
});
