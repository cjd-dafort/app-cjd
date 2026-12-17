import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { URL_API } from '../settings/settings.service';
import { CardVerification, VerifyOutcome, displayCode, normalizeCode } from './verify-card.models';

/**
 * Vérification publique d'une carte (SPEC 021, US3). Jamais reprise du cache de transfert : chaque affichage compte une
 * vérification et la réponse n'est pas mise en cache (no-store).
 */
@Injectable({ providedIn: 'root' })
export class VerifyCardService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  verify(input: string): Observable<VerifyOutcome> {
    const code = displayCode(input);
    const path = encodeURIComponent(normalizeCode(input) || '0');
    return this.http
      .get<CardVerification>(`${this.base}/api/public/cards/${path}`, { transferCache: false })
      .pipe(
        map((verification): VerifyOutcome => ({ kind: 'result', code, verification })),
        catchError((error: unknown) =>
          of<VerifyOutcome>(
            error instanceof HttpErrorResponse && error.status === 429
              ? { kind: 'limited', code }
              : { kind: 'unavailable', code },
          ),
        ),
      );
  }

  /** Photo de la carte valide, servie par l'API sur la même origine. */
  photoUrl(input: string): string {
    return `/api/public/cards/${encodeURIComponent(normalizeCode(input))}/photo`;
  }
}
