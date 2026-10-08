import { Routes } from '@angular/router';
import { connecteGuard, roleGuard } from './auth/role.guard';

export const routes: Routes = [
  {
    path: '',
    canActivate: [connecteGuard],
    loadComponent: () => import('./pages/accueil/accueil').then((m) => m.Accueil),
  },
  {
    path: 'connexion',
    loadComponent: () => import('./pages/connexion/connexion').then((m) => m.Connexion),
  },
  {
    // Page ouverte depuis l'e-mail : elle consomme le jeton par POST (jamais par GET, R-03).
    path: 'connexion/lien/:jeton',
    loadComponent: () => import('./pages/lien/lien').then((m) => m.Lien),
  },
  {
    path: 'mot-de-passe',
    canActivate: [connecteGuard],
    loadComponent: () => import('./pages/mot-de-passe/mot-de-passe').then((m) => m.MotDePasse),
  },
  {
    // Réservé aux administrateurs : la garde sert l'ergonomie, l'API reste l'autorité (R-15).
    path: 'parametres/utilisateurs',
    canActivate: [roleGuard('ADMIN')],
    loadComponent: () =>
      import('./pages/parametres/utilisateurs/utilisateurs').then((m) => m.Utilisateurs),
  },
  { path: '**', redirectTo: '' },
];
