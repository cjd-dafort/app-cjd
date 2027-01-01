import { expect, test } from '@playwright/test';
import { NAV_GROUPS } from '../projects/admin/src/app/layout/navigation';
import {
  WIDTHS,
  SITE_URL,
  cancelTransactions,
  cleanAccounts,
  expectNoHorizontalScroll,
  instantTransparency,
  latestCashTransaction,
  resetCash,
  restoreTransparency,
  seedActivities,
  signIn,
  uploadNewsPhoto,
  resetGrants,
  resetMembers,
} from './support';

/**
 * Spec 019, US2 — NFR-07 : aucun défilement horizontal de la page de 360 à 1920 px, pour chaque écran livré du
 * backoffice (liste dérivée de `navigation.ts`, donc tout écran livré rejoint le balayage) et pour `/fr` et `/ar`.
 *
 * Les écarts connus (écran sans mise en page desktop) sont déclarés dans `KNOWN_GAPS` avec leur renvoi à la spec 017 :
 * ils restent exécutés et ne sont jamais supprimés. Un écart résorbé fait échouer le test (« fixme » devenu inutile).
 */
const KNOWN_GAPS = new Map<string, string>([
  // « écran @ largeur » → raison. Rempli après la première exécution (tâche T015).
]);

const SCREENS = [
  ...new Set([
    ...NAV_GROUPS.flatMap((group) => group.items)
      .filter((item) => item.delivered)
      .map((item) => item.route),
    // Écrans livrés hors navigation : « Plus », mot de passe, utilisateurs, saisie et détail de caisse (SPEC 013,
    // pages entières au-delà de 1024 px, FR-017).
    '/more',
    '/new-password',
    '/account',
    '/settings/users',
    '/cash/new?type=EXPENSE',
    // Contrôle de caisse et clôture (SPEC 013.3).
    '/cash/closing',
    // Barème par catégorie (SPEC 022, US3).
    '/dues/scale',
    '/dues/pay',
    // Relance WhatsApp (SPEC 014.3).
    '/dues/remind',
    '/members',
    // Registre (SPEC 014.1) : ajout d'un membre, à côté de la liste sur grand écran.
    '/members/new',
    // Bureau et partenaires (SPEC 007.2) : onglet « Partenaires » au téléphone et page d'un partenaire.
    '/board',
    '/board#partners',
    '/board/partners/new',
    // Membre du bureau et anciens membres (SPEC 007.1).
    '/board/members/new',
    '/board/former',
    // Nouvelle subvention (SPEC 015.1).
    '/reports/grants/new',
    // Listes des rapports (SPEC 015.3) : onglets sur ordinateur, sections au téléphone.
    '/reports?view=categories',
    '/reports?view=grants',
    '/reports?view=accounts',
    // Publier la transparence (SPEC 015.2).
    `/reports/transparency/${new Date().getFullYear() - 1}`,
  ]),
];

test.afterAll(() => {
  resetMembers();
  resetGrants();
  cleanAccounts();
});

// Un test par largeur : la CI les répartit entre ses lots (SPEC 028).
for (const width of WIDTHS) {
  test(`backoffice : aucun défilement horizontal à ${width} px`, async ({ page, request }) => {
    test.setTimeout(240_000);
    // Détail d'une opération : la plus récente de la base de développement (le parcours `cash.spec.ts` en crée).
    const transaction = latestCashTransaction();
    let screens = /^[0-9a-f-]{36}$/i.test(transaction ?? '')
      ? [...SCREENS, `/cash/${transaction}`]
      : SCREENS;
    if (screens === SCREENS) {
      test.info().annotations.push({
        type: 'écart',
        description: 'caisse vide : détail /cash/<id> non mesuré (lancer cash.spec.ts avant)',
      });
    }
    await signIn(page, request, 'ADMIN');
    // SPEC 006.1 : une action au titre de 140 caractères (limite de la SPEC 006) donne la ligne la plus large possible
    // à la liste des actions. Créée par l'API, supprimée avec les comptes de test.
    await page.goto('/admin/');
    const seeded = await page.evaluate(async () => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const headers = { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf };
      const list = await (await fetch('/api/admin/actions')).json();
      const year: number = list.currentSchoolYear;
      const empty = { fr: null, ar: null };
      const response = await fetch('/api/admin/actions', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          photoId: null,
          date: `${year}-10-15`,
          schoolYear: year,
          place: empty,
          title: {
            fr: 'Journée de sensibilisation « Éducation pour tous » au collège de Dafort avec les familles, les enseignants et les anciens élèves du village '.slice(
              0,
              140,
            ),
            ar: null,
          },
          description: empty,
          shortNote: empty,
          featured: false,
          results: [],
        }),
      });
      return { status: response.status, id: (await response.json()).id as string };
    });
    expect(seeded.status, 'action au titre de 140 caractères créée').toBe(201);
    // SPEC 014.1 : une fiche, au nom long, à côté du registre ou à sa place selon la largeur.
    const member = await page.evaluate(async () => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const phone = '4' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0');
      const response = await fetch('/api/admin/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: JSON.stringify({
          name: `E2E Largeur Mohamed Abderrahmane Ould Cheikh Ahmed ${phone}`,
          phone,
          email: `e2e-largeur-${phone}@example.test`,
          joinedOn: '2025-09-15',
          category: 'STUDENT',
          preferredLanguage: 'FR',
        }),
      });
      return { status: response.status, id: (await response.json()).id as string };
    });
    expect(member.status, 'membre au nom long créé').toBe(201);
    screens = [...screens, `/members/${member.id}`];
    // SPEC 015.1 : la fiche et la modification d'une subvention au bailleur et à l'objet longs.
    const grant = await page.evaluate(async () => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch('/api/admin/grants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: JSON.stringify({
          funder: 'E2E Largeur Association des jeunes diplômés et des anciens élèves de la région',
          title: 'Cours de soutien, fournitures et transport des élèves de terminale '
            .repeat(3)
            .slice(0, 140),
          titleAr: 'دروس الدعم واللوازم المدرسية ونقل التلاميذ '.repeat(3).trim(),
          grantedAmount: 100000000,
          startDate: '2025-09-01',
          endDate: '2026-08-31',
          status: 'GRANTED',
          agreementReference: 'CONVENTION'.repeat(8),
          actionId: null,
          partnerId: null,
        }),
      });
      return { status: response.status, id: (await response.json()).id as string };
    });
    expect(grant.status, 'subvention aux textes longs créée').toBe(201);
    screens = [...screens, `/reports/grants/${grant.id}`, `/reports/grants/${grant.id}/edit`];
    // SPEC 006.2 : l'éditeur de cette action et son historique (titre long, deux formats) font partie du balayage.
    screens = [
      ...screens,
      `/actions/${seeded.id}`,
      `/actions/${seeded.id}/edit`,
      `/actions/${seeded.id}/history`,
    ];
    // SPEC 011.1 : une activité au détail très long, sans espace, avec beaucoup de champs changés et des valeurs arabes.
    seedActivities('Personne au nom particulièrement long pour le journal', [
      {
        action: 'cash.category.updated',
        detail: 'Fournituresscolairesettransportdesenseignants'.repeat(4),
        changes: ['nom français', 'nom arabe', 'type', 'statut', 'ordre'].map((field) => ({
          field,
          from: 'نقل المعلمين والتلاميذ إلى المدرسة',
          to: 'Transport des enseignants et des élèves vers le collège de Dafort',
          masked: false,
        })),
      },
    ]);
    const failures: string[] = [];
    await page.setViewportSize({ width, height: 900 });
    for (const route of screens) {
      // « Plus » n'existe qu'en dessous de 1024 px : au-delà, l'écran redirige vers le tableau de bord (spec 016).
      if (route === '/more' && width >= 1024) continue;
      await page.goto(`/admin${route}`);
      await page.waitForLoadState('networkidle');
      const label = `${route} @ ${width}px`;
      // L'écran attendu est réellement affiché (ni connexion, ni redirection) avant de mesurer ; le tableau de bord
      // a un titre par format (salutation au téléphone, « Tableau de bord » sur ordinateur) : on prend le visible.
      // Sur ordinateur, les pages du bureau du téléphone sont des fiches ou des onglets de `/board` (SPEC 033).
      const expected = width >= 1024 && route.startsWith('/board/') ? '/board?' : route;
      expect(page.url(), `${label} : redirigé`).toContain(`/admin${expected}`);
      await expect(
        page
          .locator(route === '/new-password' ? 'main h1' : '#content h1')
          .filter({ visible: true })
          .first(),
        `${label} : titre absent`,
      ).toBeVisible();
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
        innerWidth: window.innerWidth,
      }));
      if (scrollWidth > innerWidth && !KNOWN_GAPS.has(label)) {
        failures.push(`${label} (${scrollWidth} > ${innerWidth})`);
      }
      if (route === '/reports?view=grants' && width >= 1024) {
        // SPEC 015.3 : en-têtes, montants et statuts de la liste des subventions entiers, sans points de suspension
        // (« Projet », texte libre, est abrégé comme dans les autres listes).
        const list = page.getByRole('region', { name: 'Subventions' });
        await expect(list.locator('tbody tr').first()).toBeVisible();
        const clipped = await list.evaluate((section) =>
          [...section.querySelectorAll<HTMLElement>('thead th, tbody td')]
            .filter(
              (cell) => cell.scrollWidth > cell.clientWidth && !cell.querySelector('[dir="auto"]'),
            )
            .map((cell) => cell.textContent!.trim()),
        );
        if (clipped.length > 0) {
          failures.push(`${label} (coupé : ${clipped.join(', ')})`);
        }
      }
      if (route === `/actions/${seeded.id}`) {
        // Confirmation de suppression ouverte (feuille sous 1024 px, boîte au-delà) : rien ne déborde non plus.
        await page.locator('#button-delete').click();
        await expect(page.locator('#confirmation-delete'), `${label} : confirmation`).toBeVisible();
        const open = await page.evaluate(() => ({
          scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          innerWidth: window.innerWidth,
        }));
        if (open.scrollWidth > open.innerWidth) {
          failures.push(
            `${label} confirmation de suppression (${open.scrollWidth} > ${open.innerWidth})`,
          );
        }
        await page.locator('#button-delete-cancel').click();
      }
      if (route === `/reports/grants/${grant.id}`) {
        // « Rattacher » (SPEC 015.1) : plein écran au téléphone, panneau dans la colonne sur ordinateur, avec accès
        // à la boîte complète (recettes, autres dates).
        await page.locator('#grant-allocate').click();
        const wide = page.viewportSize()!.width >= 1024;
        if (wide) {
          await expect(page.locator('#allocate-back'), `${label} : rattacher`).toBeVisible();
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          );
          if (overflow > 0) {
            failures.push(`${label} rattacher des dépenses (+${overflow} px)`);
          }
          await page.locator('#allocate-other').click();
        }
        await expect(page.locator('#allocate-dialog'), `${label} : rattacher`).toBeVisible();
        const open = await page.evaluate(() => {
          const dialog = document.getElementById('allocate-dialog')!;
          return {
            page: document.documentElement.scrollWidth - window.innerWidth,
            dialog: dialog.scrollWidth - dialog.clientWidth,
          };
        });
        if (open.page > 0 || open.dialog > 0) {
          failures.push(`${label} rattacher (+${Math.max(open.page, open.dialog)} px)`);
        }
        await page.locator('#allocate-dialog-close').click();
      }
      if (route === '/actions') {
        // Un titre long passe à la ligne : il n'est ni coupé ni débordant (SPEC 006.1, cas limite « titre long »).
        const clipped = await page.evaluate(
          () =>
            [...document.querySelectorAll('[data-title]')].filter(
              (title) => title.scrollWidth > title.clientWidth + 1,
            ).length,
        );
        if (clipped > 0) {
          failures.push(`${label} (${clipped} titre(s) d'action coupé(s))`);
        }
      }
    }
    expect(failures, `Défilement horizontal : ${failures.join(' ; ')}`).toEqual([]);
  });
}

/** Pages de liste sur ordinateur (SPEC 011.2, FR-002) : chaque lot qui adopte le modèle ajoute la sienne. */
const LISTS = ['/cash'];

test('listes : la page ne défile pas de 1024 × 768 à 1920 × 1080, menu réduit ou non, fiche ouverte ou non (SPEC 011.2)', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  await signIn(page, request, 'ADMIN');
  await page.goto('/admin/');
  await page.evaluate(async () => {
    const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
    const call = async (path: string, body: object) =>
      (
        await fetch(`/api/admin/cashbook${path}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
          body: JSON.stringify(body),
        })
      ).json();
    const account = await call('/accounts', {
      name: `E2E Hauteurs au nom assez long ${Date.now()}`,
      type: 'CASH',
      openingBalance: 9_876_543,
    });
    for (let i = 0; i < 30; i++) {
      await call('/transactions', {
        type: 'INCOME',
        date: new Date().toISOString().slice(0, 10),
        amount: 1_234_567,
        accountId: account.id,
        categoryId: '00000000-0000-7013-8000-000000000001',
        label: `E2E hauteurs, don des familles et des anciens élèves du village n° ${i}`,
      });
    }
  });
  const failures: string[] = [];
  try {
    for (const route of LISTS) {
      for (const [width, height] of [
        [1024, 768],
        [1180, 760],
        [1366, 768],
        [1440, 900],
        [1920, 1080],
      ]) {
        await page.setViewportSize({ width, height });
        for (const collapsed of [false, true]) {
          await page.evaluate(
            (value) => localStorage.setItem('cjd-bo-sidebar-collapsed', value),
            collapsed ? '1' : '0',
          );
          await page.goto(`/admin${route}`);
          await expect(page.locator('tbody tr').first()).toBeVisible();
          await page.waitForLoadState('networkidle');
          for (const detail of [false, true]) {
            if (detail) {
              await page.locator('tbody th button').first().click();
              await expect(page.locator('#list-detail-title')).toBeFocused();
              await page.waitForLoadState('networkidle');
            }
            const label = `${route} @ ${width}×${height}${collapsed ? ', menu réduit' : ''}${detail ? ', fiche' : ''}`;
            const over = await page.evaluate(() => {
              const html = document.documentElement;
              const panel = document.getElementById('list-panel')!;
              const nav = document.querySelector('ui-data-list-pager')!.getBoundingClientRect();
              return {
                x: html.scrollWidth - innerWidth,
                y: html.scrollHeight - innerHeight,
                table: panel.scrollHeight - panel.clientHeight,
                pager: Math.round(nav.bottom - innerHeight),
              };
            });
            // En « Auto », le tableau non plus ne défile pas : il montre un nombre entier de lignes.
            if (over.x > 0 || over.y > 0 || over.table > 1 || over.pager > 0) {
              failures.push(`${label} ${JSON.stringify(over)}`);
            }
          }
        }
      }
    }
  } finally {
    await cancelTransactions(page, 'E2E hauteurs');
    resetCash();
  }
  expect(failures).toEqual([]);
});

test('connexion du backoffice : aucun défilement horizontal de 360 à 1920 px', async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/admin/login');
    await expect(page.getByRole('button', { name: 'Recevoir un lien de connexion' })).toBeVisible();
    await expectNoHorizontalScroll(page, `/login @ ${width}px`);
  }
});

for (const lang of ['fr', 'ar']) {
  test(`site public /${lang} : aucun défilement horizontal de 360 à 1920 px`, async ({ page }) => {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${SITE_URL}/${lang}`);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('cjd-hero').getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoHorizontalScroll(page, `/${lang} @ ${width}px`);
      // SPEC 008 : le menu ouvert (sous 1024 px) ne fait pas non plus défiler la page.
      if (width < 1024) {
        await page.locator('header [aria-controls="site-menu"]').click();
        await expectNoHorizontalScroll(page, `/${lang} menu ouvert @ ${width}px`);
      }
    }
  });
}

test('site en arabe : actualité, transparence et vérification sans défilement de 360 à 1920 px (SPEC 008.1)', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const saved = instantTransparency();
  await signIn(page, request, 'ADMIN');
  await page.goto('/admin/');
  const coverId = await uploadNewsPhoto(page);
  try {
    // Le titre le plus long permis et de grands montants : le cas le plus large des trois pages.
    const { slug, statuses } = await page.evaluate(async (coverId) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const statuses: number[] = [];
      const call = async (method: string, path: string, body?: unknown) => {
        const response = await fetch(`/api/admin/${path}`, {
          method,
          headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        statuses.push(response.status);
        return response.json();
      };
      const news = await call('POST', 'news', {
        coverId,
        displayDate: '2026-08-24',
        title: {
          fr: 'E2E largeurs',
          ar: 'انطلاق دروس التقوية المجانية لتلاميذ الإعدادية والثانوية في دافور '
            .repeat(3)
            .slice(0, 100)
            .trim(),
        },
        summary: { fr: 'Résumé.', ar: 'تقوية المستوى.' },
        body: { fr: 'Texte.', ar: 'نص الخبر.' },
      });
      await call('POST', `news/${news.id}/publish`, { version: news.version });

      const today = new Date();
      const current = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
      // Dernier exercice clôturé : seul publiable (SPEC 015.2).
      const year = current - 1;
      const account = await call('POST', 'cashbook/accounts', {
        name: `E2E Largeurs ${Date.now()}`,
        type: 'CASH',
        openingBalance: 0,
      });
      await call('POST', 'cashbook/transactions', {
        type: 'INCOME',
        date: `${current}-08-31`,
        amount: 9_876_543,
        accountId: account.id,
        categoryId: '00000000-0000-7013-8000-000000000001',
        label: 'E2E largeurs',
      });
      const { draft } = await call('GET', `transparency/${year}`);
      draft.expenseGroups.forEach((group: { labelAr: string }) => {
        group.labelAr = 'دعم التلاميذ وشراء اللوازم المدرسية';
      });
      draft.texts.ar = {
        intro: 'حصيلة السنة {exercice}.',
        directShare: 'من النفقات ذهبت مباشرة إلى التلاميذ.',
        remaining: 'ما زالت متاحة.',
        remainingNone: 'لا يتبقى أي مبلغ.',
      };
      const editor = await call('PUT', `transparency/${year}`, draft);
      await call('POST', `transparency/${year}/publish`, {
        version: editor.draft.version,
        figuresToken: editor.figuresToken,
      });
      return { slug: news.slug as string, statuses };
    }, coverId);
    expect(
      statuses.filter((status) => status >= 300),
      `réponses de l’API : ${statuses.join(', ')}`,
    ).toEqual([]);

    // Un seul chargement par page, puis redimensionnement : la vérification publique est limitée par minute.
    for (const [path, ready] of [
      [`/ar/actualites/${slug}`, 'main h1'],
      ['/ar/transparence', '#transparency-title'],
      ['/ar/verifier', '#verify-code'],
      ['/ar/verifier/ZZZZZZZZZZZZ', '#verify-status'],
    ]) {
      await page.goto(`${SITE_URL}${path}`);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await expect(page.locator(ready), `${path} @ ${width}px`).toBeVisible();
        await expectNoHorizontalScroll(page, `${path} @ ${width}px`);
      }
    }
  } finally {
    // L'actualité est supprimée avec le compte de test (`afterAll`).
    restoreTransparency(saved);
    await page.goto('/admin/');
    await cancelTransactions(page, 'E2E largeurs');
    resetCash();
  }
});

test('éditeur d’actualité, nouvelle et existante : FR et AR, titre long, de 360 à 1920 px (SPEC 010.2)', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/');
  const coverId = await uploadNewsPhoto(page);
  const long = (text: string) => text.repeat(4).slice(0, 100).trim();
  const titles = {
    fr: long('E2E Journée de sensibilisation « Éducation pour tous » à Dafort '),
    ar: long('انطلاق دروس التقوية المجانية لتلاميذ الإعدادية والثانوية في دافور '),
  };
  const id = await page.evaluate(
    async ({ titles, coverId }) => {
      const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
      const response = await fetch('/api/admin/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: JSON.stringify({
          coverId,
          displayDate: '2026-08-24',
          title: titles,
          summary: { fr: 'Résumé.', ar: 'تقوية المستوى.' },
          body: { fr: 'Texte.', ar: 'نص الخبر.' },
        }),
      });
      return (await response.json()).id as string;
    },
    { titles, coverId },
  );

  for (const screen of ['/news/new', `/news/${id}`]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/admin${screen}`);
    if (screen === '/news/new') {
      await page.locator('#news-title-fr').fill(titles.fr);
      await page.locator('#news-tab-ar').click();
      await page.locator('#news-title-ar').fill(titles.ar);
      await page.locator('#news-tab-fr').click();
    }
    await expect(page.locator('#news-title-fr')).toHaveValue(titles.fr);
    // La saisie est gardée d'une largeur à l'autre, sans rechargement ; bascule entre 1023 et 1024 px.
    for (const width of [...WIDTHS, 1023, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      const wide = width >= 1024;
      await expect(page.locator('#link-close')).toHaveCount(wide ? 1 : 0);
      for (const lang of ['fr', 'ar']) {
        await page.locator(`#news-tab-${lang}`).click();
        await expect(page.locator(`#news-title-${lang}`)).toBeVisible();
        await expectNoHorizontalScroll(page, `${screen} ${lang} @ ${width}px`);
      }
      await page.locator('#news-tab-fr').click();
      if (wide) {
        // FR-006 : sur ordinateur, l'éditeur tient dans l'écran ; ses colonnes défilent chez elles.
        const overflow = await page.evaluate(() => {
          const main = document.querySelector('bo-news-editor')!.closest('main');
          const root = document.documentElement;
          return Math.max(
            root.scrollHeight - root.clientHeight,
            main ? main.scrollHeight - main.clientHeight : 0,
          );
        });
        expect(overflow, `défilement de page ${screen} @ ${width}px`).toBeLessThanOrEqual(1);
      }
    }
  }
});
