import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Language } from '../language';
import { FINDINGS_EMPTY, FindingsDisplay } from './findings.models';
import { FindingsService } from './findings.service';

/**
 * Charge le constat AVANT le rendu (HTML serveur complet). `?preview=<jeton>` demande la version de travail ; l'API
 * ignore un jeton invalide, expiré ou destiné à l'accroche. Une API injoignable ne casse pas la page : repères et blocs
 * masqués.
 */
export const findingsResolver: ResolveFn<FindingsDisplay> = (route) => {
  const language = route.paramMap.get('lang') as Language;
  return inject(FindingsService)
    .read(language, route.queryParamMap.get('preview'))
    .pipe(catchError(() => of(FINDINGS_EMPTY)));
};
