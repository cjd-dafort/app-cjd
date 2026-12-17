import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { URL_API } from '../settings/settings.service';
import { CardVerification, VerifyOutcome, displayCode, normalizeCode } from './verify-card.models';

/**
 * Vérification publique d'une carte (SPEC 021, US3). La réponse du rendu serveur est reprise par le navigateur (cache
 * de transfert, en-tête `Date` compris) : une visite ne compte qu'une vérification ; une nouvelle saisie refait l'appel.
 */
@Injectable({ providedIn: 'root' })
export class VerifyCardService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  verify(input: string): Observable<VerifyOutcome> {
    const code = displayCode(input);
    const checkedAt = new Date().toISOString();
    const path = encodeURIComponent(normalizeCode(input) || '0');
    return this.http
      .get<CardVerification>(`${this.base}/api/public/cards/${path}`, {
        observe: 'response',
        transferCache: { includeHeaders: ['date'] },
      })
      .pipe(
        map((response): VerifyOutcome => ({
          kind: 'result',
          code,
          verification: response.body ?? { status: 'NOT_FOUND', card: null },
          checkedAt: instant(response.headers.get('date')) ?? checkedAt,
        })),
        catchError((error: unknown) =>
          of<VerifyOutcome>(
            error instanceof HttpErrorResponse && error.status === 429
              ? { kind: 'limited', code, checkedAt }
              : { kind: 'unavailable', code, checkedAt },
          ),
        ),
      );
  }

  /** Photo de la carte valide, servie par l'API sur la même origine. */
  photoUrl(input: string): string {
    return `/api/public/cards/${encodeURIComponent(normalizeCode(input))}/photo`;
  }
}

/** En-tête `Date` de la réponse de l'API, en ISO ; `null` s'il manque. */
function instant(header: string | null): string | null {
  const time = header ? Date.parse(header) : NaN;
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}
