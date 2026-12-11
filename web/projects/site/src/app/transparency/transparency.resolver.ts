import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Language } from '../language';
import { PublicTransparency } from './transparency.models';
import { TransparencyService } from './transparency.service';

/**
 * Synthèse publiée (ou, avec `?preview=<jeton>`, la version de travail) AVANT le rendu : HTML serveur complet. Sans
 * réponse, `null` : la section est absente et aucun lien n'y mène.
 */
export const transparencyResolver: ResolveFn<PublicTransparency | null> = (route) => {
  const language = route.paramMap.get('lang') as Language;
  return inject(TransparencyService)
    .read(language, route.queryParamMap.get('preview'))
    .pipe(catchError(() => of(null)));
};
