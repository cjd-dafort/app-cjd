import { Locator, Page, expect, test } from '@playwright/test';
import {
  SITE_URL,
  WIDTHS,
  expectNoHorizontalScroll,
  expectNoVisibleCode,
  readSetting,
  slowDown,
  verifyAccessibility,
  writeSetting,
} from './support';

/**
 * Spec 019, US3 — Site public de bout en bout, en mobile et en desktop (projets `site-mobile` et `site-desktop`).
 * Le contenu vient de l'API publique ; une donnée absente s'affiche en repère `[À CONFIRMER]`, jamais inventée.
 */
for (const lang of ['fr', 'ar'] as const) {
  test(`/${lang} : l'accroche, la photo et les boutons sont visibles sans défilement`, async ({
    page,
  }) => {
    await page.goto(`/${lang}`);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', lang);
    await expect(html).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    // Contenu dans la bonne langue : arabe sur /ar (caractères arabes ou repère), français sur /fr.
    const text = await page.locator('cjd-hero').innerText();
    if (lang === 'ar') {
      expect(text, 'aucun texte arabe sur /ar').toMatch(/[\u0600-\u06FF]|\[À CONFIRMER\]/);
    } else {
      expect(text, 'texte arabe inattendu sur /fr').not.toMatch(/[\u0600-\u06FF]/);
    }

    const viewport = page.viewportSize()!;
    const hero = page.locator('cjd-hero');
    const title = hero.getByRole('heading', { level: 1 });
    await expect(title).toBeVisible();
    // La photo est celle de l'API ; sans photo publiée, le repère [À CONFIRMER] tient sa place (rien d'inventé).
    const photo = hero.getByTestId('photo-hero');
    await expect(photo).toBeVisible();
    // Les deux boutons d'action du premier écran (SPEC 004), au premier plan, sans avoir à défiler.
    const buttons = hero.getByRole('link');
    await expect(buttons).toHaveCount(2);
    // Zones tactiles d'au moins 44 px sur mobile (constitution II).
    if (viewport.width < 1024) {
      for (const index of [0, 1]) {
        expect((await buttons.nth(index).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
    }

    for (const element of [title, photo, buttons.nth(0), buttons.nth(1)]) {
      const box = (await element.boundingBox())!;
      expect(box.y + box.height, 'élément sous la ligne de flottaison').toBeLessThanOrEqual(
        viewport.height,
      );
    }
  });

  test(`/${lang} : accessibilité sans violation`, async ({ page }) => {
    await page.goto(`/${lang}`);
    await page.waitForLoadState('networkidle');
    await verifyAccessibility(page, `site /${lang}`);
  });
}

/**
 * SPEC 008 — la page assemblée, de bout en bout, en mobile ET en desktop, en français et en arabe.
 */
const SECTIONS = [
  'findings',
  'actions',
  'about',
  'team',
  'donation',
  'partners',
  'contact',
] as const;

for (const lang of ['fr', 'ar'] as const) {
  test(`/${lang} : les sections sont dans l'ordre et chaque lien de navigation mène à la sienne (US1)`, async ({
    page,
  }) => {
    await page.goto(`/${lang}`);
    const tops: number[] = [];
    for (const id of SECTIONS) {
      const section = page.locator(`#${id}`);
      await expect(section, `section #${id}`).toHaveCount(1);
      tops.push(
        (await section.evaluate((e) => e.getBoundingClientRect().top + window.scrollY)) as number,
      );
    }
    expect(tops, 'ordre des sections (FR-002)').toEqual([...tops].sort((a, b) => a - b));
    await expect(page.locator('header')).toBeVisible();
    await expect(page.getByRole('contentinfo')).toBeVisible();
    // Une seule landmark `main`, le pied de page est dehors.
    await expect(page.locator('main')).toHaveCount(1);

    const viewport = page.viewportSize()!;
    // SPEC 027, FR-014 : un lien de section ne recharge pas la page et ne change pas de langue (navigateur en français).
    let reloads = 0;
    page.on('request', (request) => (reloads += request.isNavigationRequest() ? 1 : 0));
    for (const id of ['findings', 'actions', 'about', 'team', 'contact']) {
      if (viewport.width < 1024) {
        await openMenu(page);
      }
      await page.locator(`header nav a[href="/${lang}#${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`/${lang}#${id}$`));
      await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 0.01 });
    }
    expect(reloads, 'rechargements de la page').toBe(0);
  });

  test(`/${lang} : aucun cookie, aucune requête hors du site (FR-007)`, async ({
    page,
    context,
  }) => {
    const origin = new URL(SITE_URL).origin;
    const foreign: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (!url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith('blob:')) {
        foreign.push(url);
      }
    });
    const depositing: string[] = [];
    page.on('response', async (response) => {
      if ((await response.headerValue('set-cookie')) !== null) {
        depositing.push(response.url());
      }
    });
    await page.goto(`/${lang}`);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForLoadState('networkidle');
    expect(foreign, 'requêtes vers un autre domaine').toEqual([]);
    expect(depositing, 'réponses qui déposent un cookie').toEqual([]);
    expect(await context.cookies(), 'cookies').toEqual([]);
  });

  test(`/${lang} : le balisage de référencement et de partage est dans le HTML (US6)`, async ({
    request,
  }) => {
    const html = await (await request.get(`${SITE_URL}/${lang}`)).text();
    expect(html).toContain(`<html lang="${lang}"`);
    expect(html).toMatch(/rel="canonical" href="[^"]+\/(fr|ar)"/);
    expect(html).toContain('hreflang="fr"');
    expect(html).toContain('hreflang="ar"');
    expect(html).toContain('hreflang="x-default"');
    expect(html).toContain('property="og:locale"');
    expect(html).toContain('name="twitter:card"');
  });
}

test('le sélecteur de langue conserve la section en cours (US2)', async ({ page }) => {
  await page.goto('/fr#actions');
  const link = page.locator('header').getByRole('link', { name: 'عربي' });
  await expect(link).toHaveAttribute('href', '/ar#actions');
  await link.click();
  await expect(page).toHaveURL(/\/ar#actions$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('header').getByRole('link', { name: 'Français' })).toHaveAttribute(
    'href',
    '/fr#actions',
  );
});

/** Charge `/lang` jusqu'à ce que le prédicat soit vrai : une valeur écrite en base n'apparaît qu'après le cache (30 s). */
async function reloadUntil(
  page: Page,
  path: string,
  read: () => Promise<boolean>,
  label: string,
): Promise<void> {
  // Pages et réponses de l'API publique sont gardées 30 à 60 s par le navigateur : sans cela, chaque rechargement
  // relirait l'ancienne valeur. Intercepter les requêtes, même sans les modifier, désactive ce cache.
  await page.route('**/*', (route) => route.continue());
  await expect
    .poll(
      async () => {
        await page.goto(path);
        return read();
      },
      { message: label, timeout: 80_000, intervals: [2_000, 5_000] },
    )
    .toBe(true);
}

/** Bouton du menu du téléphone. */
const menuButton = (page: Page) => page.locator('header [aria-controls="site-menu"]');

/** Ouvre le menu du téléphone d'un seul appui, que la page soit prête ou non (SPEC 029). */
async function openMenu(page: Page): Promise<void> {
  await menuButton(page).click();
  await expect(page.locator('#site-menu')).toBeVisible();
}

/** Le serveur marque les composants avec `ngh` ; Angular retire ces marques quand la page est prête (hydratée). */
const isReady = (page: Page) => page.evaluate(() => !document.querySelector('[ngh]'));
const waitUntilReady = (page: Page) => expect.poll(() => isReady(page)).toBe(true);

/** Lien « Faire un don » de l'en-tête : au téléphone dans le menu déplié, sur ordinateur dans la barre. */
async function clickDonation(page: Page): Promise<void> {
  if (page.viewportSize()!.width < 1024) {
    await openMenu(page);
  }
  await page.locator('header a[href$="#donation"]:visible').first().click();
}

for (const [lang, close] of [
  ['fr', 'Fermer le menu'],
  ['ar', 'إغلاق القائمة'],
] as const) {
  test(`/${lang} : un seul appui ouvre le menu avant que la page soit prête (SPEC 029, US2)`, async ({
    page,
  }) => {
    test.skip(page.viewportSize()!.width >= 1024, 'le bouton du menu n’existe que sous 1024 px');
    const menu = page.locator('#site-menu');
    await slowDown(page, /\.js(\?|$)/, 400);

    // SC-002 : 8 premiers appuis sur 8.
    for (let attempt = 1; attempt <= 8; attempt++) {
      await page.goto(`/${lang}`, { waitUntil: 'commit' });
      await menuButton(page).tap();
      expect(await isReady(page), 'appui fait avant que la page soit prête').toBe(false);
      await waitUntilReady(page);
      await expect(menu, `appui n° ${attempt}`).toBeVisible();
      await expect(menuButton(page)).toHaveAttribute('aria-label', close);
    }
    await verifyAccessibility(page, `/${lang}, menu ouvert avant que la page soit prête`);
    await menuButton(page).tap();
    await expect(menu).toBeHidden();

    // Deux appuis précoces : ouvert, puis refermé.
    await page.goto(`/${lang}`, { waitUntil: 'commit' });
    await menuButton(page).tap();
    await menuButton(page).tap();
    expect(await isReady(page), 'appuis faits avant que la page soit prête').toBe(false);
    await waitUntilReady(page);
    await expect(menu).toBeHidden();

    // Au clavier.
    await page.goto(`/${lang}`, { waitUntil: 'commit' });
    await menuButton(page).press('Enter');
    expect(await isReady(page), 'touche pressée avant que la page soit prête').toBe(false);
    await waitUntilReady(page);
    await expect(menu).toBeVisible();
    await expect(menu.locator('a').first()).toBeFocused();

    // Sans appui, le menu reste fermé.
    await page.goto(`/${lang}`, { waitUntil: 'commit' });
    await waitUntilReady(page);
    await expect(menu).toBeHidden();
  });
}

for (const path of ['/ar', '/ar/nulle-part']) {
  test(`${path} : le point final de « C.J.D. » reste après le D (SPEC 008, FR-001)`, async ({
    page,
  }) => {
    await page.goto(path);
    const brand = page.locator('header').getByText('C.J.D.', { exact: true });
    await expect(brand).toBeVisible();
    const positions = await brand.evaluate((element) => {
      const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode()!;
      const start = text.textContent!.indexOf('C.J.D.');
      return [0, 1, 2, 3, 4, 5].map((index) => {
        const range = document.createRange();
        range.setStart(text, start + index);
        range.setEnd(text, start + index + 1);
        return range.getBoundingClientRect().left;
      });
    });
    // Chaque caractère est affiché à droite du précédent.
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    // Le nom reste aligné sur son sous-titre, au début de la ligne (à droite) : bord du texte, et non du bloc étiré.
    const end = (text: Locator) =>
      text.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect().right;
      });
    const tagline = page.locator('header').getByText('دعم مدرسي');
    expect(Math.abs((await end(brand)) - (await end(tagline)))).toBeLessThan(2);
  });
}

test('le menu s’ouvre même si les scripts n’arrivent jamais (SPEC 029, US2)', async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 1024, 'le bouton du menu n’existe que sous 1024 px');
  await page.route(/\.js(\?|$)/, (route) => route.abort());
  for (const lang of ['fr', 'ar']) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/${lang}`);
    // VoiceOver sur iPhone tait l'état ouvert ou fermé d'un `<summary>` en `inline-block` (WebKit 230408).
    await expect(menuButton(page)).toHaveCSS('display', 'block');
    // 44 px au moins, et icône centrée même avec une police agrandie.
    for (const fontSize of ['16px', '24px']) {
      const { size, offset } = await menuButton(page).evaluate((button, value) => {
        document.documentElement.style.fontSize = value;
        const outer = button.getBoundingClientRect();
        const icon = button.querySelector('svg')!.getBoundingClientRect();
        document.documentElement.style.fontSize = '';
        return {
          size: Math.min(outer.width, outer.height),
          offset: Math.max(
            Math.abs(outer.x + outer.width / 2 - icon.x - icon.width / 2),
            Math.abs(outer.y + outer.height / 2 - icon.y - icon.height / 2),
          ),
        };
      }, fontSize);
      expect(size).toBeGreaterThanOrEqual(44);
      expect(offset, `icône centrée, police ${fontSize}`).toBeLessThan(1);
    }
    await menuButton(page).tap();
    await expect(page.locator('#site-menu')).toBeVisible();
    await verifyAccessibility(page, `/${lang}, menu ouvert sans que la page soit prête`);
    // Passage à une largeur d'ordinateur : le menu y est affiché une seule fois, sans bouton.
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.locator('#site-menu')).toBeVisible();
    await expect(menuButton(page)).toBeHidden();
    await expectNoHorizontalScroll(page, `/${lang}, menu ouvert puis largeur d'ordinateur`);
  }
});

test('« Faire un don » mène aux numéros et « Copier » les copie (US3)', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'permissions du presse-papiers : Chromium seulement');
  test.setTimeout(150_000);
  const saved = readSetting('donation_bankily');
  writeSetting('donation_bankily', '22334455');
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const row = page.getByTestId('donation-bankily');
    await reloadUntil(
      page,
      '/fr',
      async () => (await row.innerText()).includes('22 33 44 55'),
      'numéro de don affiché',
    );
    await clickDonation(page);
    await expect(page).toHaveURL(/#donation$/);
    await expect(row).toBeInViewport();
    // Le lien d'ancre recharge la page : un clic sur « Copier » fait avant l'hydratation serait perdu.
    await page.waitForLoadState('networkidle');
    const button = row.getByRole('button');
    await button.click();
    await expect(button).toHaveText('Copié');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('22334455');
    await expect(row.getByRole('status')).toContainText('copié');
    await expect(button).toHaveText('Copier le numéro', { timeout: 4000 }); // retour après 2 s
  } finally {
    writeSetting('donation_bankily', saved);
  }
});

test('« Écrire sur WhatsApp » prérempli dans la langue de la page (US5)', async ({ page }) => {
  test.setTimeout(200_000);
  const saved = readSetting('main_phone');
  writeSetting('main_phone', '22334455');
  try {
    for (const lang of ['fr', 'ar'] as const) {
      const link = page.locator('#contact-whatsapp');
      // Le nouveau numéro, pas seulement le lien : un numéro déjà en ligne (données de démonstration) reste servi
      // tant que le cache de l'API n'est pas vidé.
      await reloadUntil(
        page,
        `/${lang}`,
        async () =>
          (await link.count()) === 1 &&
          ((await link.getAttribute('href')) ?? '').includes('wa.me/22222334455?'),
        'lien WhatsApp',
      );
      const href = (await link.getAttribute('href'))!;
      expect(href).toContain('https://wa.me/22222334455?text=');
      const message = decodeURIComponent(href.split('?text=')[1]);
      expect(message).toMatch(lang === 'ar' ? /[؀-ۿ]/ : /Bonjour/);
    }
    writeSetting('main_phone', null);
    await reloadUntil(
      page,
      '/fr',
      async () => (await page.locator('#contact-whatsapp').count()) === 0,
      'lien WhatsApp masqué sans téléphone',
    );
  } finally {
    writeSetting('main_phone', saved);
  }
});

test('« / » redirige selon la langue préférée du navigateur (US1)', async ({ playwright }) => {
  const cases: [string, string][] = [
    ['ar-MR,ar;q=0.9,fr;q=0.5', '/ar'],
    ['fr-FR,fr;q=0.9,ar;q=0.5', '/fr'],
    ['en-US,en;q=0.9', '/fr'],
    ['', '/fr'],
  ];
  const context = await playwright.request.newContext({ baseURL: SITE_URL });
  for (const [header, expected] of cases) {
    const response = await context.get('/', {
      headers: { 'Accept-Language': header },
      maxRedirects: 0,
    });
    expect(response.status(), header).toBe(302);
    expect(response.headers()['location'], header).toBe(expected);
  }
  await context.dispose();
});

test('animations réduites : aucun contenu masqué (FR-004)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/fr');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('.cjd-pending')).toHaveCount(0);
});

test('une langue inconnue donne la page « introuvable » et une ancre inconnue ne casse rien', async ({
  page,
}) => {
  const response = await page.goto('/de');
  expect(response?.status()).toBe(404);
  await page.goto('/fr#xyz');
  await expect(page.locator('cjd-hero').getByRole('heading', { level: 1 })).toBeVisible();
});

/** SPEC 010.1 — page introuvable : actualité hors ligne ou lien incomplet, dans la langue de l'adresse. */
for (const { lang, other, title, news, home } of [
  {
    lang: 'fr',
    other: 'ar',
    title: 'Cette page n’existe plus',
    news: 'Voir les actualités',
    home: 'Page d’accueil',
  },
  {
    lang: 'ar',
    other: 'fr',
    title: 'هذه الصفحة لم تعد موجودة',
    news: 'عرض الأخبار',
    home: 'الصفحة الرئيسية',
  },
]) {
  for (const path of [`/${lang}/actualites/actualite-retiree-e2e`, `/${lang}/actualites`]) {
    test(`${path} : page introuvable en 404, sans impasse`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      // Le HTML du serveur est déjà dans la bonne langue.
      expect(await response!.text()).toContain(title);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(page.locator(`main p[lang="${other}"]`)).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
      await expect(page.getByRole('link', { name: news })).toHaveAttribute('href', `/${lang}#news`);
      await verifyAccessibility(page, `page introuvable ${lang}`);
      await expectNoHorizontalScroll(page, `page introuvable ${lang}`);
    });
  }

  test(`/${lang} introuvable : les deux boutons mènent aux actualités et à l’accueil`, async ({
    page,
  }) => {
    await page.goto(`/${lang}/nulle-part`);
    await page.getByRole('link', { name: news }).click();
    await expect(page).toHaveURL(new RegExp(`/${lang}#news$`));
    await page.goto(`/${lang}/nulle-part`);
    await page.getByRole('link', { name: home, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${lang}$`));
    await expect(page.locator('cjd-hero').getByRole('heading', { level: 1 })).toBeVisible();
  });
}

test('page introuvable : aucun défilement horizontal de 360 à 1920 px (NFR-07)', async ({
  page,
}) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    for (const lang of ['fr', 'ar']) {
      await page.goto(`/${lang}/nulle-part`);
      await expectNoHorizontalScroll(page, `page introuvable ${lang} à ${width} px`);
    }
  }
});

test('plan du site et consignes d’exploration (US6)', async ({ request }) => {
  const sitemap = await request.get(`${SITE_URL}/api/public/sitemap.xml`);
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain('hreflang="ar"');
  const robots = await request.get(`${SITE_URL}/api/public/robots.txt`);
  expect(await robots.text()).toContain('Disallow: /api/');
});

test('tout lien de section porte l’adresse de la page affichée (SPEC 027, FR-014)', async ({
  page,
}) => {
  for (const lang of ['fr', 'ar']) {
    await page.goto(`/${lang}`);
    // Une ancre courte (« #contact ») mènerait à « / », donc à la langue du navigateur.
    await expect(page.locator('a[href^="#"]')).toHaveCount(0);
    for (const place of ['header', 'cjd-hero', 'cjd-findings', 'cjd-support', 'cjd-site-footer']) {
      const links = page.locator(`${place} a[href^="/${lang}#"]`);
      expect(await links.count(), `${place} sur /${lang}`).toBeGreaterThan(0);
    }
  }
});

test('« Aller au contenu » reste sur la page affichée (SPEC 027, FR-014)', async ({ page }) => {
  for (const path of ['/ar', '/ar/verifier']) {
    await page.goto(path);
    await page.locator('a[href$="#main"]').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${path}#main$`));
    await expect(page.locator('#main')).toBeFocused();
  }
});

test.describe('sans JavaScript (cas limite)', () => {
  test.use({ javaScriptEnabled: false });

  test('tout le contenu reste lisible dans le HTML du serveur', async ({ page }) => {
    await page.goto('/fr');
    await expect(page.locator('cjd-hero').getByRole('heading', { level: 1 })).toBeVisible();
    for (const id of SECTIONS) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }
    // Le lien de langue mène (au moins) à l'autre page.
    await expect(page.locator('header').getByRole('link', { name: 'عربي' })).toHaveAttribute(
      'href',
      /^\/ar/,
    );
  });

  for (const lang of ['fr', 'ar'] as const) {
    test(`/${lang} : navigation visible et utilisable, sans code affiché (SPEC 027, US1)`, async ({
      page,
    }) => {
      const phone = page.viewportSize()!.width < 1024;
      await page.goto(`/${lang}`);
      await expectNoVisibleCode(page, `/${lang} sans JavaScript`);

      const header = page.locator('cjd-site-header header');
      const links = page.locator('#site-menu a:visible');
      await expect(header.locator('[aria-controls="site-menu"]')).toBeHidden();
      expect(await links.count()).toBeGreaterThanOrEqual(5);
      // Le menu est dans le flux : il ne recouvre pas le contenu.
      const box = (await header.boundingBox())!;
      const title = (await page.locator('h1').first().boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(title.y);
      const menu = (await page.locator('#site-menu').boundingBox())!;
      expect(menu.y + menu.height).toBeLessThanOrEqual(box.y + box.height);

      // Chaque lien mène à sa section, que l'en-tête ne cache pas.
      const hrefs = await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
      for (const href of hrefs) {
        await page.goto(`/${lang}`);
        const link = page.locator(`#site-menu a[href="${href}"]`);
        await link.focus();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(new RegExp(`${href}$`));
        expect(href.startsWith(`/${lang}#`), href).toBe(true);
        await expect(page.locator(href.slice(href.indexOf('#')))).toBeInViewport();
        if (phone) {
          await expect(header, `en-tête encore affiché sur ${href}`).not.toBeInViewport();
        }
      }
      // Zones tactiles d'au moins 44 px. Pas d'axe ici : il a besoin de JavaScript dans la page.
      for (const link of await links.all()) {
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
    });
  }

  test('aucun code affiché sur les autres pages (SPEC 027, FR-001)', async ({ page }) => {
    for (const lang of ['fr', 'ar']) {
      for (const path of ['nulle-part', 'transparence', 'verifier', 'verifier/AAAA-AAAA']) {
        await page.goto(`/${lang}/${path}`);
        await expect(page.locator('h1').first()).toBeVisible();
        await expectNoVisibleCode(page, `/${lang}/${path} sans JavaScript`);
      }
    }
  });

  test('aucun défilement horizontal de 360 à 1920 px (SPEC 027, FR-002)', async ({ page }) => {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      for (const lang of ['fr', 'ar']) {
        await page.goto(`/${lang}`);
        await expect(page.locator('#site-menu a').first()).toBeVisible();
        await expectNoHorizontalScroll(page, `/${lang} sans JavaScript à ${width} px`);
        const header = (await page.locator('cjd-site-header header').boundingBox())!;
        const title = (await page.locator('h1').first().boundingBox())!;
        expect(header.y + header.height, `titre à ${width} px`).toBeLessThanOrEqual(title.y);
      }
    }
  });
});
