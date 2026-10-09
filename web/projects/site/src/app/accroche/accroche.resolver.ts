import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Langue } from '../langue';
import { AFFICHAGE_VIDE, AffichageAccroche } from './accroche.models';
import { AccrocheService } from './accroche.service';

/**
 * Charge l'accroche AVANT le rendu : le HTML du serveur contient déjà les textes, et le navigateur reprend la réponse
 * (cache de transfert) sans second appel ni scintillement. `?apercu=<jeton>` demande la version de travail ; l'API
 * ignore un jeton invalide ou expiré. Une API injoignable ne casse pas la page : elle affiche des repères.
 */
export const accrocheResolver: ResolveFn<AffichageAccroche> = (route) => {
  const langue = route.paramMap.get('lang') as Langue;
  return inject(AccrocheService)
    .lire(langue, route.queryParamMap.get('apercu'))
    .pipe(catchError(() => of(AFFICHAGE_VIDE)));
};
