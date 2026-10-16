import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Language } from '../language';
import { URL_API } from '../settings/settings.service';
import { HeroDisplay } from './hero.models';

/**
 * Lecture de l'accroche publique. Pendant le rendu serveur, la réponse est reprise par le navigateur (cache de
 * transfert d'Angular), sauf pour un aperçu : une réponse d'aperçu n'est jamais réutilisée ni mise en cache.
 */
@Injectable({ providedIn: 'root' })
export class HeroService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  read(language: Language, preview?: string | null): Observable<HeroDisplay> {
    const params: Record<string, string> = { lang: language };
    if (preview) {
      params['preview'] = preview;
    }
    return this.http.get<HeroDisplay>(`${this.base}/api/public/hero`, {
      params,
      transferCache: preview ? false : true,
    });
  }
}
