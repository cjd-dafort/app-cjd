import { inject } from '@angular/core';
import { CanMatchFn, ResolveFn, Routes, UrlSegment } from '@angular/router';
import { TranslocoService, Translation } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { accrocheResolver } from './accroche/accroche.resolver';
import { estLangue, Langue, LangueService } from './langue';

const langueValide: CanMatchFn = (_route, segments: UrlSegment[]) => estLangue(segments[0]?.path);

/**
 * Applique la langue (lang/dir) et charge son dictionnaire AVANT le rendu :
 * le routeur attend le résolveur, donc le HTML rendu par le serveur contient déjà les textes.
 */
const langueResolver: ResolveFn<Translation> = (route): Observable<Translation> => {
  const langue = route.paramMap.get('lang') as Langue;
  inject(LangueService).appliquer(langue);
  const transloco = inject(TranslocoService);
  transloco.setActiveLang(langue);
  return transloco.load(langue);
};

export const routes: Routes = [
  // La redirection selon Accept-Language se fait dans server.ts ; ici, repli vers le français.
  { path: '', pathMatch: 'full', redirectTo: 'fr' },
  {
    path: ':lang',
    canMatch: [langueValide],
    resolve: { i18n: langueResolver, accroche: accrocheResolver },
    loadComponent: () => import('./pages/accueil/accueil').then((m) => m.Accueil),
  },
  {
    path: '**',
    loadComponent: () => import('./pages/introuvable/introuvable').then((m) => m.Introuvable),
  },
];
