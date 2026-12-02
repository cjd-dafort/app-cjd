import { isDevMode } from '@angular/core';
import { Routes } from '@angular/router';
import { connectedGuard, roleGuard } from './auth/role.guard';
import { BoShell } from './layout/bo-shell';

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
    // Page ouverte depuis l'e-mail : elle consomme le jeton par POST (jamais par GET, R-03).
    path: 'login/link/:token',
    title: 'Connexion en cours · Backoffice C.J.D.',
    loadComponent: () => import('./pages/link/link').then((m) => m.Link),
  },
  {
    // Coque du backoffice (SPEC 016) : menu latéral ou barre d'onglets autour de toutes les pages protégées.
    path: '',
    component: BoShell,
    canActivate: [connectedGuard],
    children: [
      {
        path: '',
        title: 'Accueil · Backoffice C.J.D.',
        loadComponent: () => import('./pages/home/home').then((m) => m.Home),
      },
      {
        path: 'more',
        title: 'Plus · Backoffice C.J.D.',
        loadComponent: () => import('./pages/more/more').then((m) => m.More),
      },
      {
        path: 'password',
        title: 'Mon mot de passe · Backoffice C.J.D.',
        loadComponent: () => import('./pages/password/password').then((m) => m.Password),
      },
      {
        // Accroche de la page d'accueil (SPEC 004) : administrateurs seulement ; l'API reste l'autorité.
        path: 'home-page',
        title: 'Page d’accueil · Backoffice C.J.D.',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/home-page/home-page').then((m) => m.HomePage),
      },
      {
        // Constat et résultats (SPEC 005) : administrateurs seulement ; l'API reste l'autorité.
        path: 'findings',
        title: 'Constat et résultats · Backoffice C.J.D.',
        canActivate: [roleGuard('ADMIN')],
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
            path: 'new',
            title: 'Nouvelle action · Backoffice C.J.D.',
            loadComponent: () =>
              import('./pages/actions/action-editor').then((m) => m.ActionEditor),
          },
          {
            path: ':id',
            title: 'Modifier l’action · Backoffice C.J.D.',
            loadComponent: () =>
              import('./pages/actions/action-editor').then((m) => m.ActionEditor),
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
            path: 'new',
            title: 'Nouvelle actualité · Backoffice C.J.D.',
            loadComponent: () => import('./pages/news/news-editor').then((m) => m.NewsEditor),
          },
          {
            path: ':id',
            title: 'Modifier l’actualité · Backoffice C.J.D.',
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
        loadComponent: () => import('./pages/board/board-page').then((m) => m.BoardPage),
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
        // Caisse (SPEC 013) : trésorier et administrateurs ; validation, refus, annulation et catégories réservés aux
        // administrateurs (API). Le détail d'une opération s'ouvre à côté du journal (ordinateur) ou à sa place (téléphone).
        path: 'cash',
        title: 'Caisse · Backoffice C.J.D.',
        canActivate: [roleGuard('TREASURER')],
        loadComponent: () => import('./pages/cash/cash-page').then((m) => m.CashPage),
        children: [
          {
            path: 'new',
            title: 'Nouvelle opération · Backoffice C.J.D.',
            loadComponent: () =>
              import('./pages/cash/transaction-form').then((m) => m.TransactionForm),
          },
          {
            path: ':id/edit',
            title: 'Modifier l’opération · Backoffice C.J.D.',
            loadComponent: () =>
              import('./pages/cash/transaction-form').then((m) => m.TransactionForm),
          },
          {
            path: ':id',
            title: 'Opération · Backoffice C.J.D.',
            loadComponent: () =>
              import('./pages/cash/transaction-detail').then((m) => m.TransactionDetail),
          },
        ],
      },
      {
        // Paramètres du site (SPEC 002) : administrateurs seulement ; l'API reste l'autorité.
        path: 'settings',
        title: 'Paramètres · Backoffice C.J.D.',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/settings/settings').then((m) => m.Settings),
      },
      {
        // Réservé aux administrateurs : la garde sert l'ergonomie, l'API reste l'autorité (R-15).
        path: 'settings/users',
        title: 'Utilisateurs · Backoffice C.J.D.',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/settings/users/users').then((m) => m.Users),
      },
      ...routesDevelopment,
    ],
  },
  { path: '**', redirectTo: '' },
];
