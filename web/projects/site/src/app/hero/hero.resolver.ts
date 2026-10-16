import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Language } from '../language';
import { DISPLAY_EMPTY, HeroDisplay } from './hero.models';
import { HeroService } from './hero.service';

/**
 * Charge l'accroche AVANT le rendu : le HTML du serveur contient déjà les textes, et le navigateur reprend la réponse
 * (cache de transfert) sans second appel ni scintillement. `?apercu=<jeton>` demande la version de travail ; l'API
 * ignore un jeton invalide ou expiré. Une API injoignable ne casse pas la page : elle affiche des repères.
 */
export const heroResolver: ResolveFn<HeroDisplay> = (route) => {
  const language = route.paramMap.get('lang') as Language;
  return inject(HeroService)
    .read(language, route.queryParamMap.get('preview'))
    .pipe(catchError(() => of(DISPLAY_EMPTY)));
};
