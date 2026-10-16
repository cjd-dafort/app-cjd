import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Language } from '../language';
import { URL_API } from '../settings/settings.service';
import { AboutDisplay } from './about.models';

/** Lecture publique du bloc « Qui sommes-nous » (la réponse du rendu serveur est reprise par le navigateur). */
@Injectable({ providedIn: 'root' })
export class AboutService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  read(language: Language): Observable<AboutDisplay> {
    return this.http.get<AboutDisplay>(`${this.base}/api/public/about`, {
      params: { lang: language },
      transferCache: true,
    });
  }
}
