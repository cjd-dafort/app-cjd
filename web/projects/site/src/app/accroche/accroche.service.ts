import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Langue } from '../langue';
import { URL_API } from '../parametres/parametres.service';
import { AffichageAccroche } from './accroche.models';

/**
 * Lecture de l'accroche publique. Pendant le rendu serveur, la réponse est reprise par le navigateur (cache de
 * transfert d'Angular), sauf pour un aperçu : une réponse d'aperçu n'est jamais réutilisée ni mise en cache.
 */
@Injectable({ providedIn: 'root' })
export class AccrocheService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  lire(langue: Langue, apercu?: string | null): Observable<AffichageAccroche> {
    const params: Record<string, string> = { lang: langue };
    if (apercu) {
      params['apercu'] = apercu;
    }
    return this.http.get<AffichageAccroche>(`${this.base}/api/public/accroche`, {
      params,
      transferCache: apercu ? false : true,
    });
  }
}
