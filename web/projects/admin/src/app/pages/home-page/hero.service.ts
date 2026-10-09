import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Problem } from '../../auth/auth.models';
import { HeroAdmin, LanguageHero, PreviewLink, PublicationResult, HeroInput } from './hero.models';

/** Conflit de version (409) : une autre personne a modifié l'accroche depuis le chargement de l'écran. */
export interface Conflict {
  detail: string;
  updatedBy: string | null;
  updatedAt: string | null;
}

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

/** Corps `problem+json` d'une erreur d'API, ou `null`. */
export function problemDe(error: unknown): (Problem & Record<string, unknown>) | null {
  return error instanceof HttpErrorResponse && error.error && typeof error.error === 'object'
    ? (error.error as Problem & Record<string, unknown>)
    : null;
}

/** Détail d'un conflit de version (409 portant `modifiePar`), sinon `null` (autre 409, autre erreur). */
export function conflictDe(error: unknown): Conflict | null {
  if (!(error instanceof HttpErrorResponse) || error.status !== 409) {
    return null;
  }
  const problem = problemDe(error);
  if (!problem || !('updatedAt' in problem)) {
    return null;
  }
  return {
    detail: problem.detail ?? 'Une autre personne a modifié l’accroche. Rechargez la page.',
    updatedBy: (problem['updatedBy'] as string | undefined) ?? null,
    updatedAt: (problem['updatedAt'] as string | undefined) ?? null,
  };
}

/** Erreurs de validation (422) par champ (`titre.fr`, `motValeur.ar`, `photoId`…). */
export function errorsFields(error: unknown): Record<string, string> {
  if (!(error instanceof HttpErrorResponse) || error.status !== 422) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const e of problemDe(error)?.errors ?? []) {
    result[e.field] ??= e.message;
  }
  return result;
}
