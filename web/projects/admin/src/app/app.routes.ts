import { isDevMode } from '@angular/core';
import { Routes } from '@angular/router';
import { connecteGuard, roleGuard } from './auth/role.guard';

/** Page d'essai du sélecteur de médias (SPEC 003) : jamais servie en production. */
const routesDeveloppement: Routes = isDevMode()
  ? [
      {
        path: 'essai-medias',
        title: 'Essai des médias · Backoffice C.J.D.',
        canActivate: [connecteGuard],
        loadComponent: () => import('./pages/essai-medias/essai-medias').then((m) => m.EssaiMedias),
      },
    ]
  : [];

export const routes: Routes = [
  {
    path: '',
    title: 'Accueil · Backoffice C.J.D.',
    canActivate: [connecteGuard],
    loadComponent: () => import('./pages/accueil/accueil').then((m) => m.Accueil),
  },
  {
    path: 'connexion',
    title: 'Connexion · Backoffice C.J.D.',
    loadComponent: () => import('./pages/connexion/connexion').then((m) => m.Connexion),
  },
  {
    // Page ouverte depuis l'e-mail : elle consomme le jeton par POST (jamais par GET, R-03).
    path: 'connexion/lien/:jeton',
    title: 'Connexion en cours · Backoffice C.J.D.',
    loadComponent: () => import('./pages/lien/lien').then((m) => m.Lien),
  },
  {
    path: 'mot-de-passe',
    title: 'Mon mot de passe · Backoffice C.J.D.',
    canActivate: [connecteGuard],
    loadComponent: () => import('./pages/mot-de-passe/mot-de-passe').then((m) => m.MotDePasse),
  },
  {
    // Accroche de la page d'accueil (SPEC 004) : administrateurs seulement ; l'API reste l'autorité.
    path: 'page-accueil',
    title: 'Page d’accueil · Backoffice C.J.D.',
    canActivate: [roleGuard('ADMIN')],
    loadComponent: () => import('./pages/page-accueil/page-accueil').then((m) => m.PageAccueil),
  },
  {
    // Paramètres du site (SPEC 002) : administrateurs seulement ; l'API reste l'autorité.
    path: 'parametres',
    title: 'Paramètres · Backoffice C.J.D.',
    canActivate: [roleGuard('ADMIN')],
    loadComponent: () => import('./pages/parametres/parametres').then((m) => m.Parametres),
  },
  {
    // Réservé aux administrateurs : la garde sert l'ergonomie, l'API reste l'autorité (R-15).
    path: 'parametres/utilisateurs',
    title: 'Utilisateurs · Backoffice C.J.D.',
    canActivate: [roleGuard('ADMIN')],
    loadComponent: () =>
      import('./pages/parametres/utilisateurs/utilisateurs').then((m) => m.Utilisateurs),
  },
  ...routesDeveloppement,
  { path: '**', redirectTo: '' },
];
