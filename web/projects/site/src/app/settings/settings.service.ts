import { HttpClient } from '@angular/common/http';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Language } from '../language';
import { PublicSettings } from './settings.models';

/**
 * Préfixe de l'API pour les appels faits depuis le serveur de rendu (adresse absolue, ex. `http://api:8080`).
 * Vide dans le navigateur : l'API est sur la même origine. Fourni par la configuration serveur (SPEC 008).
 */
export const URL_API = new InjectionToken<string>('URL_API', {
  providedIn: 'root',
  factory: () => '',
});

/**
 * Lecture des paramètres publics. Pas de valeur par défaut : une donnée absente reste un repère `[…]` (constitution V).
 * Pendant le rendu serveur, la réponse est reprise par le navigateur (cache de transfert d'Angular), sans second appel.
 */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  read(language: Language): Observable<PublicSettings> {
    return this.http.get<PublicSettings>(`${this.base}/api/public/settings`, {
      params: { lang: language },
    });
  }
}
