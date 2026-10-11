import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Language } from '../language';
import { ACTIONS_EMPTY, ActionsDisplay } from './actions.models';
import { ActionsService } from './actions.service';

/**
 * Charge les actions AVANT le rendu (HTML serveur complet). `?preview=<jeton>` montre une action dans sa version de
 * travail ; l'API ignore un jeton invalide ou destiné à un autre contenu. Une API injoignable ne casse pas la page.
 */
export const actionsResolver: ResolveFn<ActionsDisplay> = (route) => {
  const language = route.paramMap.get('lang') as Language;
  return inject(ActionsService)
    .read(language, route.queryParamMap.get('preview'))
    .pipe(catchError(() => of(ACTIONS_EMPTY)));
};
