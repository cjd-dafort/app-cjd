import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Probleme } from '../../auth/auth.models';
import {
  AccrocheAdmin,
  LangueAccroche,
  LienApercu,
  ResultatPublication,
  SaisieAccroche,
} from './accroche.models';

/** Conflit de version (409) : une autre personne a modifié l'accroche depuis le chargement de l'écran. */
export interface Conflit {
  detail: string;
  modifiePar: string | null;
  modifieLe: string | null;
}

/** Appels de l'accroche (réservés aux administrateurs côté API). */
@Injectable({ providedIn: 'root' })
export class AccrocheService {
  private readonly http = inject(HttpClient);

  lire(): Promise<AccrocheAdmin> {
    return firstValueFrom(this.http.get<AccrocheAdmin>('/api/admin/accroche'));
  }

  enregistrer(saisie: SaisieAccroche): Promise<AccrocheAdmin> {
    return firstValueFrom(this.http.put<AccrocheAdmin>('/api/admin/accroche', saisie));
  }

  publier(version: number): Promise<ResultatPublication> {
    return firstValueFrom(
      this.http.post<ResultatPublication>('/api/admin/accroche/publier', { version }),
    );
  }

  /** Adresse d'aperçu (jeton de 10 minutes) dans la langue de l'onglet actif. */
  lienApercu(langue: LangueAccroche): Promise<LienApercu> {
    return firstValueFrom(
      this.http.get<LienApercu>('/api/admin/accroche/apercu', { params: { lang: langue } }),
    );
  }
}

/** Corps `problem+json` d'une erreur d'API, ou `null`. */
export function problemeDe(erreur: unknown): (Probleme & Record<string, unknown>) | null {
  return erreur instanceof HttpErrorResponse && erreur.error && typeof erreur.error === 'object'
    ? (erreur.error as Probleme & Record<string, unknown>)
    : null;
}

/** Détail d'un conflit de version (409 portant `modifiePar`), sinon `null` (autre 409, autre erreur). */
export function conflitDe(erreur: unknown): Conflit | null {
  if (!(erreur instanceof HttpErrorResponse) || erreur.status !== 409) {
    return null;
  }
  const probleme = problemeDe(erreur);
  if (!probleme || !('modifieLe' in probleme)) {
    return null;
  }
  return {
    detail: probleme.detail ?? 'Une autre personne a modifié l’accroche. Rechargez la page.',
    modifiePar: (probleme['modifiePar'] as string | undefined) ?? null,
    modifieLe: (probleme['modifieLe'] as string | undefined) ?? null,
  };
}

/** Erreurs de validation (422) par champ (`titre.fr`, `motValeur.ar`, `photoId`…). */
export function erreursChamps(erreur: unknown): Record<string, string> {
  if (!(erreur instanceof HttpErrorResponse) || erreur.status !== 422) {
    return {};
  }
  const resultat: Record<string, string> = {};
  for (const e of problemeDe(erreur)?.erreurs ?? []) {
    resultat[e.champ] ??= e.message;
  }
  return resultat;
}
