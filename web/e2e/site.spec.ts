import { expect, test } from '@playwright/test';
import { SITE_URL, readSetting, verifyAccessibility, writeSetting } from './support';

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
    await expect(page.locator('footer')).toBeVisible();
    // Une seule landmark `main`, le pied de page est dehors.
    await expect(page.locator('main')).toHaveCount(1);

    const viewport = page.viewportSize()!;
    for (const id of ['findings', 'actions', 'about', 'team', 'contact']) {
      if (viewport.width < 1024) {
        await page.locator('header button[aria-controls="site-menu"]').click();
      }
      await page.locator(`header nav a[href="#${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 0.01 });
    }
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
    await page.goto(`/${lang}`);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForLoadState('networkidle');
    expect(foreign, 'requêtes vers un autre domaine').toEqual([]);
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

test('« Faire un don » mène aux numéros et « Copier » les copie (US3)', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'permissions du presse-papiers : Chromium seulement');
  const saved = { bankily: readSetting('donation_bankily'), phone: readSetting('main_phone') };
  writeSetting('donation_bankily', '22334455');
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/fr');
    await page
      .locator('header a[href="#donation"]')
      .first()
      .click({ trial: false })
      .catch(async () => {
        await page.locator('header button[aria-controls="site-menu"]').click();
        await page.locator('header nav a[href="#donation"]').click();
      });
    await expect(page).toHaveURL(/#donation$/);
    const row = page.getByTestId('donation-bankily');
    await expect(row).toBeInViewport();
    await expect(row).toContainText('22 33 44 55');
    const button = row.getByRole('button');
    await button.click();
    await expect(button).toHaveText('Copié');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('22334455');
    await expect(row.getByRole('status')).toContainText('copié');
    await expect(button).toHaveText('Copier le numéro', { timeout: 4000 }); // retour après 2 s
  } finally {
    writeSetting('donation_bankily', saved.bankily);
  }
});

test('« Écrire sur WhatsApp » prérempli dans la langue de la page (US5)', async ({ page }) => {
  const saved = readSetting('main_phone');
  writeSetting('main_phone', '22334455');
  try {
    for (const lang of ['fr', 'ar'] as const) {
      await page.goto(`/${lang}`);
      const link = page.locator('#contact-whatsapp');
      const href = (await link.getAttribute('href'))!;
      expect(href).toContain('https://wa.me/22222334455?text=');
      const message = decodeURIComponent(href.split('?text=')[1]);
      expect(message).toMatch(lang === 'ar' ? /[\u0600-\u06FF]/ : /Bonjour/);
    }
    writeSetting('main_phone', null);
    await page.goto('/fr');
    await expect(page.locator('#contact-whatsapp')).toHaveCount(0);
  } finally {
    writeSetting('main_phone', saved);
  }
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

test('plan du site et consignes d’exploration (US6)', async ({ request }) => {
  const sitemap = await request.get(`${SITE_URL}/api/public/sitemap.xml`);
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain('hreflang="ar"');
  const robots = await request.get(`${SITE_URL}/api/public/robots.txt`);
  expect(await robots.text()).toContain('Disallow: /api/');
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
});
