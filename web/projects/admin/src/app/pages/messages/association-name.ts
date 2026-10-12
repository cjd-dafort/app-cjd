import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SiteLanguage } from './messages.models';

/** Repli quand le nom de l'association n'est pas encore renseigné : un mot générique, jamais un nom inventé. */
const FALLBACK: Record<SiteLanguage, string> = { FR: 'le club', AR: 'النادي' };

/**
 * Nom de l'association dans la langue d'un message, lu dans les paramètres publics (lisibles par les éditeurs, contrairement
 * aux paramètres d'administration) : sert aux formules d'accueil des réponses. Un nom absent ou resté au repère `[…]`
 * donne le mot générique.
 */
@Injectable({ providedIn: 'root' })
export class AssociationName {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<SiteLanguage, Promise<string>>();

  read(language: SiteLanguage): Promise<string> {
    let name = this.cache.get(language);
    if (!name) {
      name = firstValueFrom(
        this.http.get<{ settings: Record<string, { value?: string }> }>('/api/public/settings', {
          params: { lang: language.toLowerCase() },
        }),
      )
        .then((result) => result.settings['name']?.value?.trim() || FALLBACK[language])
        .catch(() => FALLBACK[language]);
      this.cache.set(language, name);
    }
    return name;
  }
}
