import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanMatchFn, ResolveFn, Routes, UrlSegment } from '@angular/router';
import { TranslocoService, Translation } from '@jsverse/transloco';
import { Observable, of } from 'rxjs';
import { actionsResolver } from './actions/actions.resolver';
import { newsPageResolver, newsResolver } from './news/news.resolver';
import { findingsResolver } from './findings/findings.resolver';
import { heroResolver } from './hero/hero.resolver';
import { teamResolver } from './team/team.resolver';
import { aboutResolver } from './about/about.resolver';
import { settingsResolver } from './settings/settings.resolver';
import { transparencyResolver } from './transparency/transparency.resolver';
import { isLanguage, Language, LanguageService, otherLanguage } from './language';
import { verifyCardResolver } from './verify-card/verify-card.resolver';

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

/**
 * La page de maintenance de l'accueil (SPEC 008.2) affiche les deux langues : le serveur charge aussi l'autre avant le
 * rendu, sinon ses textes sortiraient vides. Rien de plus n'est téléchargé par le navigateur.
 */
export const otherLanguageResolver: ResolveFn<Translation | null> = (route) => {
  if (!isPlatformServer(inject(PLATFORM_ID))) return of(null);
  return inject(TranslocoService).load(otherLanguage(route.paramMap.get('lang') as Language));
};

export const routes: Routes = [
  // La redirection selon Accept-Language se fait dans server.ts ; ici, repli vers le français.
  { path: '', pathMatch: 'full', redirectTo: 'fr' },
  {
    path: ':lang',
    canMatch: [languageValid],
    resolve: {
      i18n: languageResolver,
      otherI18n: otherLanguageResolver,
      hero: heroResolver,
      findings: findingsResolver,
      actions: actionsResolver,
      news: newsResolver,
      team: teamResolver,
      settings: settingsResolver,
      about: aboutResolver,
      transparency: transparencyResolver,
    },
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  {
    path: ':lang/actualites/:slug',
    canMatch: [languageValid],
    resolve: { i18n: languageResolver, news: newsPageResolver, settings: settingsResolver },
    loadComponent: () => import('./pages/news/news-page').then((m) => m.NewsPage),
  },
  {
    // Synthèse de transparence seule, imprimable (SPEC 015) ; 404 sans synthèse dans la langue.
    path: ':lang/transparence',
    canMatch: [languageValid],
    resolve: {
      i18n: languageResolver,
      transparency: transparencyResolver,
      settings: settingsResolver,
    },
    loadComponent: () => import('./transparency/transparency-page').then((m) => m.TransparencyPage),
  },
  {
    // Vérification publique d'une carte de membre (SPEC 021, US3) : jamais indexée, jamais mise en cache (server.ts).
    path: ':lang/verifier',
    canMatch: [languageValid],
    resolve: { i18n: languageResolver, settings: settingsResolver },
    loadComponent: () => import('./verify-card/verify-card-page').then((m) => m.VerifyCardPage),
  },
  {
    path: ':lang/verifier/:code',
    canMatch: [languageValid],
    resolve: {
      i18n: languageResolver,
      verification: verifyCardResolver,
      settings: settingsResolver,
    },
    loadComponent: () => import('./verify-card/verify-card-page').then((m) => m.VerifyCardPage),
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];
