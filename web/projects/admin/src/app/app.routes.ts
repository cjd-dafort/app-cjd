import { onBoardWhenWide } from './pages/board/desktop/desktop-route';
import { isDevMode } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanMatchFn,
  Routes,
  UrlMatcher,
  UrlSegment,
} from '@angular/router';
import { connectedGuard, roleGuard } from './auth/role.guard';
import { BoShell } from './layout/bo-shell';
import { unsavedChangesGuard, unsavedChildGuard } from './shared/unsaved-changes';

/**
 * Lance le téléchargement d'un écran dès que l'adresse est reconnue (`canMatch` passe avant les gardes de session),
 * en parallèle de `/api/auth/me` au lieu d'après : un aller-retour réseau de moins au téléphone (T061, LCP mobile).
 * Ne protège rien et laisse toujours passer : le rôle reste vérifié par `roleGuard` et par l'API.
 */
const prefetch =
  (load: () => Promise<unknown>): CanMatchFn =>
  () => {
    void load().catch(() => undefined);
    return true;
  };
/** `new` et `:id/edit` : une seule route, pour garder l'écran et son message après la création (SPEC 006.3, R-09). */
const actionEditor: UrlMatcher = (segments) => {
  if (segments.length === 1 && segments[0].path === 'new') {
    return { consumed: segments };
  }
  return segments.length === 2 && segments[1].path === 'edit'
    ? { consumed: segments, posParams: { id: segments[0] } }
    : null;
};
/** Un seul segment : « new » (création, sans paramètre) ou l'identifiant (paramètre `id`). */
const newOrId: UrlMatcher = (segments) => {
  if (segments.length !== 1) {
    return null;
  }
  const posParams: Record<string, UrlSegment> =
    segments[0].path === 'new' ? {} : { id: segments[0] };
  return { consumed: segments, posParams };
};
const cashPage = () => import('./pages/cash/cash-page');
const transactionForm = () => import('./pages/cash/transaction-form');
// Modules partagés des écrans de la caisse : sans ce préchargement, le navigateur ne les découvre qu'après avoir reçu
// l'écran, soit un aller-retour de plus.
const cashShared = () => import('./pages/cash/cash.service');
const transactionDetail = () => import('./pages/cash/transaction-detail');

/** Page d'essai du sélecteur de médias (SPEC 003) : jamais servie en production. */
const routesDevelopment: Routes = isDevMode()
  ? [
      {
        path: 'trial-media',
        title: 'Essai des médias · Backoffice C.J.D.',
        loadComponent: () =>
          import('./pages/media-playground/media-playground').then((m) => m.MediaPlayground),
      },
    ]
  : [];

export const routes: Routes = [
  {
    path: 'login',
    title: 'Connexion · Backoffice C.J.D.',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    // « Mot de passe oublié » (SPEC 001.1) : demande du lien puis « Vérifiez votre boîte e-mail ».
    path: 'forgot-password',
    title: 'Mot de passe oublié · Backoffice C.J.D.',
    loadComponent: () =>
      import('./pages/forgot-password/forgot-password').then((m) => m.ForgotPassword),
  },
  {
    // Nouveau mot de passe (SPEC 001.1) : autonome comme la planche, hors coque ; session requise.
    path: 'new-password',
    title: 'Nouveau mot de passe · Backoffice C.J.D.',
    canActivate: [connectedGuard],
    loadComponent: () => import('./pages/password/password').then((m) => m.Password),
  },
  {
    // Ancienne adresse : redirigée vers l'écran « Nouveau mot de passe ».
    path: 'password',
    pathMatch: 'full',
    redirectTo: 'new-password',
  },
  {
    // Page ouverte depuis l'e-mail : elle consomme le jeton par POST (jamais par GET, R-03).
    path: 'login/link/:token',
    title: 'Connexion en cours · Backoffice C.J.D.',
    loadComponent: () => import('./pages/link/link').then((m) => m.Link),
  },
  {
    // Bilan de l'AG imprimable (SPEC 015, US5.1) : sans coque, impression navigateur (PDF).
    path: 'reports/print/annual',
    title: 'Bilan de l’AG (impression) · Backoffice C.J.D.',
    canActivate: [connectedGuard, roleGuard('TREASURER')],
    loadComponent: () => import('./pages/reports/print/annual-print').then((m) => m.AnnualPrint),
  },
  {
    // Version publique imprimable de l'état des cotisations (SPEC 015, US4.2) : sans coque, aucun nom.
    path: 'reports/dues/print',
    title: 'État des cotisations (impression) · Backoffice C.J.D.',
    canActivate: [connectedGuard, roleGuard('TREASURER')],
    loadComponent: () => import('./pages/reports/print/dues-print').then((m) => m.DuesPrint),
  },
  {
    // Coque du backoffice (SPEC 016) : menu latéral ou barre d'onglets autour de toutes les pages protégées.
    path: '',
    component: BoShell,
    canActivate: [connectedGuard],
    children: [
      {
        path: '',
        title: 'Tableau de bord · Backoffice C.J.D.',
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'more',
        title: 'Plus · Backoffice C.J.D.',
        loadComponent: () => import('./pages/more/more').then((m) => m.More),
      },
      {
        // Mon compte (SPEC 001.2) : tous les rôles ; l'API ne renvoie jamais que les données du compte connecté.
        path: 'account',
        title: 'Mon compte · Backoffice C.J.D.',
        loadComponent: () => import('./pages/account/account').then((m) => m.Account),
      },
      {
        // Accroche de la page d'accueil (SPEC 004) : éditeurs et administrateurs (SPEC 032) ; l'API reste l'autorité.
        path: 'home-page',
        title: 'Page d’accueil · Backoffice C.J.D.',
        canActivate: [roleGuard('EDITOR')],
        loadComponent: () => import('./pages/home-page/home-page').then((m) => m.HomePage),
      },
      {
        // Constat et résultats (SPEC 005) : éditeurs et administrateurs (SPEC 032) ; l'API reste l'autorité.
        path: 'findings',
        title: 'Constat et résultats · Backoffice C.J.D.',
        canActivate: [roleGuard('EDITOR')],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./pages/findings/findings').then((m) => m.Findings),
      },
      {
        // Actions (SPEC 006) : éditeurs et administrateurs ; la suppression reste réservée aux administrateurs (API).
        path: 'actions',
        title: 'Actions · Backoffice C.J.D.',
        canActivate: [roleGuard('EDITOR')],
        loadComponent: () => import('./pages/actions/actions-page').then((m) => m.ActionsPage),
        children: [
          {
            matcher: actionEditor,
            title: (route: ActivatedRouteSnapshot) =>
              route.paramMap.has('id')
                ? 'Modifier l’action · Backoffice C.J.D.'
                : 'Nouvelle action · Backoffice C.J.D.',
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import('./pages/actions/action-editor').then((m) => m.ActionEditor),
          },
          {
            path: ':id/history',
            title: 'Historique de l’action · Backoffice C.J.D.',
            loadComponent: () =>
              import('./pages/actions/action-history').then((m) => m.ActionHistory),
          },
          {
            path: ':id',
            title: 'Fiche de l’action · Backoffice C.J.D.',
            loadComponent: () => import('./pages/actions/action-sheet').then((m) => m.ActionSheet),
          },
        ],
      },
      {
        // Actualités (SPEC 010) : éditeurs et administrateurs.
        path: 'news',
        title: 'Actualités · Backoffice C.J.D.',
        canActivate: [roleGuard('EDITOR')],
        loadComponent: () => import('./pages/news/news-page').then((m) => m.NewsPage),
        children: [
          {
            // « new » et « :id » sur une seule route : après la création, l'adresse devient celle de l'actualité sans
            // recréer l'éditeur, qui garde l'action en cours (programmation, publication) et son message.
            matcher: newOrId,
            title: (route: ActivatedRouteSnapshot) =>
              route.paramMap.has('id')
                ? 'Modifier l’actualité · Backoffice C.J.D.'
                : 'Nouvelle actualité · Backoffice C.J.D.',
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () => import('./pages/news/news-editor').then((m) => m.NewsEditor),
          },
        ],
      },
      {
        // Bureau et partenaires (SPEC 007) : éditeurs et administrateurs ; suppression et textes « Devenir partenaire »
        // réservés aux administrateurs (API).
        path: 'board',
        title: 'Bureau et partenaires · Backoffice C.J.D.',
        canActivate: [roleGuard('EDITOR')],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./pages/board/board-page').then((m) => m.BoardPage),
      },
      {
        // Membre du bureau (SPEC 007.1) : page dédiée ; suppression et lien au registre réservés aux administrateurs (API).
        path: 'board/members/new',
        title: 'Ajouter un membre du bureau · Backoffice C.J.D.',
        canActivate: [roleGuard('EDITOR'), onBoardWhenWide(() => ({ member: 'new' }))],
        loadComponent: () => import('./pages/board/member-page').then((m) => m.MemberPage),
      },
      {
        path: 'board/members/:id',
        title: 'Modifier un membre du bureau · Backoffice C.J.D.',
        canActivate: [
          roleGuard('EDITOR'),
          onBoardWhenWide((route) => ({ member: route.params['id'] })),
        ],
        loadComponent: () => import('./pages/board/member-page').then((m) => m.MemberPage),
      },
      {
        path: 'board/former',
        title: 'Anciens membres du bureau · Backoffice C.J.D.',
        canActivate: [roleGuard('EDITOR'), onBoardWhenWide(() => ({ tab: 'former' }))],
        loadComponent: () => import('./pages/board/former-page').then((m) => m.FormerPage),
      },
      {
        // Partenaire (SPEC 007.2) : page dédiée ; la suppression reste réservée aux administrateurs (API).
        path: 'board/partners/new',
        title: 'Ajouter un partenaire · Backoffice C.J.D.',
        canActivate: [roleGuard('EDITOR'), onBoardWhenWide(() => ({ partner: 'new' }))],
        loadComponent: () => import('./pages/board/partner-page').then((m) => m.PartnerPage),
      },
      {
        path: 'board/partners/:id',
        title: 'Modifier un partenaire · Backoffice C.J.D.',
        canActivate: [
          roleGuard('EDITOR'),
          onBoardWhenWide((route) => ({ partner: route.params['id'] })),
        ],
        loadComponent: () => import('./pages/board/partner-page').then((m) => m.PartnerPage),
      },
      {
        // Qui sommes-nous (SPEC 008) : éditeurs et administrateurs en lecture ; l'écriture est réservée aux administrateurs (API).
        path: 'about',
        title: 'Qui sommes-nous · Backoffice C.J.D.',
        canActivate: [roleGuard('EDITOR')],
        loadComponent: () => import('./pages/about/about-page').then((m) => m.AboutPage),
      },
      {
        // Messages du formulaire de contact (SPEC 009) : éditeurs et administrateurs ; suppression et export CSV réservés
        // aux administrateurs (API). Le détail s'ouvre à côté de la liste (ordinateur) ou à sa place (téléphone).
        path: 'messages',
        title: 'Messages · Backoffice C.J.D.',
        canActivate: [roleGuard('EDITOR')],
        loadComponent: () => import('./pages/messages/messages-page').then((m) => m.MessagesPage),
        canDeactivate: [unsavedChangesGuard],
        // La fiche PC se remplace sans `router-outlet` : la garde doit aussi jouer entre `/messages` et `/messages/:id`.
        runGuardsAndResolvers: 'always',
        children: [
          {
            path: ':id',
            title: 'Message · Backoffice C.J.D.',
            loadComponent: () =>
              import('./pages/messages/message-detail').then((m) => m.MessageDetail),
          },
        ],
      },
      {
        // Contrôle de caisse et clôture du mois (SPEC 013.3), avant `cash` : `closing` n'est pas une opération.
        path: 'cash/closing',
        title: 'Contrôle et clôture · Backoffice C.J.D.',
        canActivate: [roleGuard('TREASURER')],
        loadComponent: () => import('./pages/cash/closing-page').then((m) => m.ClosingPage),
      },
      {
        // Caisse (SPEC 013) : trésorier et administrateurs ; validation, refus, annulation et catégories réservés aux
        // administrateurs (API). Le détail d'une opération s'ouvre à côté du journal (ordinateur) ou à sa place (téléphone).
        path: 'cash',
        title: 'Caisse · Backoffice C.J.D.',
        canMatch: [prefetch(() => Promise.all([cashPage(), cashShared()]))],
        canActivate: [roleGuard('TREASURER')],
        loadComponent: () => cashPage().then((m) => m.CashPage),
        canDeactivate: [unsavedChangesGuard],
        canActivateChild: [unsavedChildGuard],
        children: [
          {
            path: 'new',
            title: 'Nouvelle opération · Backoffice C.J.D.',
            canMatch: [prefetch(() => Promise.all([transactionForm(), import('@angular/forms')]))],
            loadComponent: () => transactionForm().then((m) => m.TransactionForm),
            canDeactivate: [unsavedChangesGuard],
          },
          {
            path: ':id/edit',
            title: 'Modifier l’opération · Backoffice C.J.D.',
            canMatch: [prefetch(() => Promise.all([transactionForm(), import('@angular/forms')]))],
            loadComponent: () => transactionForm().then((m) => m.TransactionForm),
          },
          {
            path: ':id',
            title: 'Opération · Backoffice C.J.D.',
            canMatch: [prefetch(transactionDetail)],
            loadComponent: () => transactionDetail().then((m) => m.TransactionDetail),
            canDeactivate: [unsavedChangesGuard],
          },
        ],
      },
      {
        // Cotisations (SPEC 014) : trésorier et administrateurs ; barème, annulation et anonymisation réservés aux
        // administrateurs (API). Une cotisation par exercice (décision du 2026-12-06).
        path: 'dues',
        title: 'Cotisations · Backoffice C.J.D.',
        canActivate: [roleGuard('TREASURER')],
        loadComponent: () => import('./pages/dues/dues-page').then((m) => m.DuesPage),
      },
      {
        // Encaisser une cotisation (SPEC 022, US2) : `?member=` et `?year=` facultatifs.
        path: 'dues/pay',
        title: 'Encaisser une cotisation · Backoffice C.J.D.',
        canActivate: [roleGuard('TREASURER')],
        loadComponent: () => import('./pages/dues/payment-page').then((m) => m.PaymentPage),
      },
      {
        // Relancer les cotisations en retard (SPEC 014.3) : `?member=` et `?year=` facultatifs.
        path: 'dues/remind',
        title: 'Relancer · Backoffice C.J.D.',
        canActivate: [roleGuard('TREASURER')],
        loadComponent: () => import('./pages/dues/reminder-page').then((m) => m.ReminderPage),
      },
      {
        // Barème par catégorie (SPEC 022, US3) : administrateurs seulement ; l'API reste l'autorité.
        path: 'dues/scale',
        title: 'Barème des cotisations · Backoffice C.J.D.',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/dues/scale-page').then((m) => m.ScalePage),
      },
      {
        // Cartes de membre (SPEC 021) : trésorier et administrateurs ; révocation réservée aux administrateurs (API).
        path: 'cards',
        canActivate: [roleGuard('TREASURER')],
        children: [
          {
            path: '',
            title: 'Cartes de membre · Backoffice C.J.D.',
            loadComponent: () => import('./pages/cards/cards-page').then((m) => m.CardsPage),
          },
          {
            path: ':memberId',
            title: 'Carte d’un membre · Backoffice C.J.D.',
            loadComponent: () => import('./pages/cards/member-card').then((m) => m.MemberCardPage),
          },
        ],
      },
      {
        // Rapports financiers (SPEC 015) : trésorier et administrateurs ; la synthèse publique est écrite par un
        // administrateur (API).
        path: 'reports',
        title: 'Rapports · Backoffice C.J.D.',
        canActivate: [roleGuard('TREASURER')],
        loadComponent: () => import('./pages/reports/reports-page').then((m) => m.ReportsPage),
      },
      {
        // Subventions (SPEC 015.1, US1) : ajout et modification.
        path: 'reports/grants/new',
        title: 'Nouvelle subvention · Backoffice C.J.D.',
        canActivate: [roleGuard('TREASURER')],
        loadComponent: () => import('./pages/reports/grant-form').then((m) => m.GrantForm),
      },
      {
        // Fiche d'une subvention, rattachement et rapport du bailleur (SPEC 015.1, US2 à US4).
        path: 'reports/grants/:id',
        title: 'Subvention · Backoffice C.J.D.',
        canActivate: [roleGuard('TREASURER')],
        loadComponent: () => import('./pages/reports/grant-page').then((m) => m.GrantPage),
      },
      {
        // Publier la transparence (SPEC 015.2) : administrateur seulement.
        path: 'reports/transparency/:year',
        title: 'Publier la transparence · Backoffice C.J.D.',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () =>
          import('./pages/reports/transparency-editor').then((m) => m.TransparencyEditor),
      },
      {
        path: 'reports/grants/:id/edit',
        title: 'Modifier une subvention · Backoffice C.J.D.',
        canActivate: [roleGuard('TREASURER')],
        loadComponent: () => import('./pages/reports/grant-form').then((m) => m.GrantForm),
      },
      {
        // Registre des membres (SPEC 014 et 014.1) : la fiche et l'ajout s'ouvrent à côté de la liste (grand écran) ou
        // à sa place.
        path: 'members',
        title: 'Registre des membres · Backoffice C.J.D.',
        canActivate: [roleGuard('TREASURER')],
        loadComponent: () => import('./pages/members/members-page').then((m) => m.MembersPage),
        children: [
          {
            path: 'new',
            title: 'Ajouter un membre · Backoffice C.J.D.',
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () => import('./pages/members/member-form').then((m) => m.MemberForm),
          },
          // Ancienne adresse de modification : la fiche se modifie sur place.
          { path: ':id/edit', redirectTo: ':id' },
          {
            path: ':id',
            title: 'Membre · Backoffice C.J.D.',
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import('./pages/members/member-detail').then((m) => m.MemberDetail),
          },
        ],
      },
      {
        // Paramètres du site (SPEC 002) : administrateurs seulement ; l'API reste l'autorité.
        path: 'settings',
        title: 'Paramètres · Backoffice C.J.D.',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/settings/settings').then((m) => m.Settings),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        // Réservé aux administrateurs : la garde sert l'ergonomie, l'API reste l'autorité (R-15).
        path: 'settings/users',
        title: 'Utilisateurs · Backoffice C.J.D.',
        canActivate: [roleGuard('ADMIN')],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./pages/settings/users/users').then((m) => m.Users),
      },
      {
        // Journal d'activité complet (SPEC 011, FR-003) : administrateurs seulement ; l'API reste l'autorité.
        path: 'activity',
        title: 'Journal d’activité · Backoffice C.J.D.',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/activity/activity-page').then((m) => m.ActivityPage),
      },
      ...routesDevelopment,
    ],
  },
  { path: '**', redirectTo: '' },
];
