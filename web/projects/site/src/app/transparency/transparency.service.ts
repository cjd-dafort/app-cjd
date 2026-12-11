import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, throwError } from 'rxjs';
import { Language } from '../language';
import { URL_API } from '../settings/settings.service';
import { PublicTransparency } from './transparency.models';

/**
 * Synthèse de transparence publiée dans la langue (SPEC 015, FR-011) ; `null` s'il n'y en a pas (404) : la section,
 * son lien de navigation et sa page sont alors absents. Un jeton d'aperçu montre la version de travail, jamais
 * reprise du cache de transfert.
 */
@Injectable({ providedIn: 'root' })
export class TransparencyService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  read(language: Language, preview?: string | null): Observable<PublicTransparency | null> {
    const params: Record<string, string> = { lang: language };
    if (preview) {
      params['preview'] = preview;
    }
    return this.http
      .get<PublicTransparency>(`${this.base}/api/public/transparency`, {
        params,
        transferCache: preview ? false : true,
      })
      .pipe(
        catchError((error: unknown) =>
          error instanceof HttpErrorResponse && error.status === 404
            ? of(null)
            : throwError(() => error),
        ),
      );
  }
}
