import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Language } from '../language';
import { URL_API } from '../settings/settings.service';
import { ActionsDisplay } from './actions.models';

/**
 * Lecture des actions publiques. Pendant le rendu serveur, la réponse est reprise par le navigateur (cache de
 * transfert), sauf pour un aperçu : une réponse d'aperçu n'est jamais réutilisée.
 */
@Injectable({ providedIn: 'root' })
export class ActionsService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  read(language: Language, preview?: string | null): Observable<ActionsDisplay> {
    const params: Record<string, string> = { lang: language };
    if (preview) {
      params['preview'] = preview;
    }
    return this.http.get<ActionsDisplay>(`${this.base}/api/public/actions`, {
      params,
      transferCache: preview ? false : true,
    });
  }
}
