import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { conflictDe as conflictOf } from '../../shared/api-errors';
import { HeroAdmin, LanguageHero, PreviewLink, PublicationResult, HeroInput } from './hero.models';

export type { Conflict } from '../../shared/api-errors';
export { errorsFields, problemDe } from '../../shared/api-errors';

/** Appels de l'accroche (réservés aux administrateurs côté API). */
@Injectable({ providedIn: 'root' })
export class HeroService {
  private readonly http = inject(HttpClient);

  read(): Promise<HeroAdmin> {
    return firstValueFrom(this.http.get<HeroAdmin>('/api/admin/hero'));
  }

  save(input: HeroInput): Promise<HeroAdmin> {
    return firstValueFrom(this.http.put<HeroAdmin>('/api/admin/hero', input));
  }

  publish(version: number): Promise<PublicationResult> {
    return firstValueFrom(
      this.http.post<PublicationResult>('/api/admin/hero/publish', { version }),
    );
  }

  /** Adresse d'aperçu (jeton de 10 minutes) dans la langue de l'onglet actif. */
  linkPreview(language: LanguageHero): Promise<PreviewLink> {
    return firstValueFrom(
      this.http.get<PreviewLink>('/api/admin/hero/preview', { params: { lang: language } }),
    );
  }
}

/** Conflit de version de l'accroche (409 portant `updatedAt`), sinon `null`. */
export function conflictDe(error: unknown) {
  return conflictOf(error, 'Une autre personne a modifié l’accroche. Rechargez la page.');
}
