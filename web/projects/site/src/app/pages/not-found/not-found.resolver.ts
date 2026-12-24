import { inject } from '@angular/core';
import { ResolveFn, UrlSegment } from '@angular/router';
import { Translation, TranslocoService } from '@jsverse/transloco';
import { catchError, Observable, of } from 'rxjs';
import { isLanguage, Language, LanguageService } from '../../language';
import { PublicSettings, SETTINGS_EMPTY } from '../../settings/settings.models';
import { SettingsService } from '../../settings/settings.service';

/** Applique la langue (lang/dir) et charge son dictionnaire. À appeler dans un contexte d'injection. */
export function loadLanguage(language: Language): Observable<Translation> {
  inject(LanguageService).apply(language);
  const transloco = inject(TranslocoService);
  transloco.setActiveLang(language);
  return transloco.load(language);
}

/** Langue d'une adresse inconnue : son premier segment s'il est une langue du site, sinon le français. */
export function urlLanguage(segments: UrlSegment[]): Language {
  const first = segments[0]?.path;
  return isLanguage(first) ? first : 'fr';
}

/** La route `**` n'a pas de paramètre `:lang` : la langue vient de l'adresse demandée (SPEC 010.1, FR-001). */
export const notFoundLanguageResolver: ResolveFn<Translation> = (route) =>
  loadLanguage(urlLanguage(route.url));

/** Paramètres publics (logo) de la page introuvable ; une API injoignable ne casse pas la page. */
export const notFoundSettingsResolver: ResolveFn<PublicSettings> = (route) =>
  inject(SettingsService)
    .read(urlLanguage(route.url))
    .pipe(catchError(() => of(SETTINGS_EMPTY)));
