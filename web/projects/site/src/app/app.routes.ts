import { inject } from '@angular/core';
import { CanMatchFn, ResolveFn, Routes, UrlSegment } from '@angular/router';
import { TranslocoService, Translation } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { actionsResolver } from './actions/actions.resolver';
import { findingsResolver } from './findings/findings.resolver';
import { heroResolver } from './hero/hero.resolver';
import { teamResolver } from './team/team.resolver';
import { aboutResolver } from './about/about.resolver';
import { settingsResolver } from './settings/settings.resolver';
import { transparencyResolver } from './transparency/transparency.resolver';
import { isLanguage, Language, LanguageService } from './language';

const languageValid: CanMatchFn = (_route, segments: UrlSegment[]) => isLanguage(segments[0]?.path);

/**
 * Applique la langue (lang/dir) et charge son dictionnaire AVANT le rendu :
 * le routeur attend le résolveur, donc le HTML rendu par le serveur contient déjà les textes.
 */
const languageResolver: ResolveFn<Translation> = (route): Observable<Translation> => {
  const language = route.paramMap.get('lang') as Language;
  inject(LanguageService).apply(language);
  const transloco = inject(TranslocoService);
  transloco.setActiveLang(language);
  return transloco.load(language);
};

export const routes: Routes = [
  // La redirection selon Accept-Language se fait dans server.ts ; ici, repli vers le français.
  { path: '', pathMatch: 'full', redirectTo: 'fr' },
  {
    path: ':lang',
    canMatch: [languageValid],
    resolve: {
      i18n: languageResolver,
      hero: heroResolver,
      findings: findingsResolver,
      actions: actionsResolver,
      team: teamResolver,
      settings: settingsResolver,
      about: aboutResolver,
      transparency: transparencyResolver,
    },
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];
