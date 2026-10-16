import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { Language } from '../language';

/**
 * Un bilan est-il publié ? (SPEC 008, FR-013). Tant que la SPEC 015 n'est pas livrée, la réponse est « non » :
 * la section « Transparence » est absente de la page, de la navigation et du plan du site. La SPEC 015 remplace cette
 * lecture par `GET /api/public/transparence?lang=`.
 */
@Injectable({ providedIn: 'root' })
export class TransparencyService {
  published(_language: Language): Observable<boolean> {
    return of(false);
  }
}
