import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Language } from '../language';
import { URL_API } from '../settings/settings.service';
import { FindingsDisplay } from './findings.models';

/**
 * Lecture du constat public. Pendant le rendu serveur, la réponse est reprise par le navigateur (cache de transfert),
 * sauf pour un aperçu : une réponse d'aperçu n'est jamais réutilisée ni mise en cache.
 */
@Injectable({ providedIn: 'root' })
export class FindingsService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  read(language: Language, preview?: string | null): Observable<FindingsDisplay> {
    const params: Record<string, string> = { lang: language };
    if (preview) {
      params['preview'] = preview;
    }
    return this.http.get<FindingsDisplay>(`${this.base}/api/public/findings`, {
      params,
      transferCache: preview ? false : true,
    });
  }
}
