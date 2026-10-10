import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  FindingsAdmin,
  FindingsInput,
  FindingsPublicationResult,
  Language,
  PreviewLink,
} from './findings.models';

/** Appels du constat et des résultats (réservés aux administrateurs côté API). */
@Injectable({ providedIn: 'root' })
export class FindingsService {
  private readonly http = inject(HttpClient);

  read(): Promise<FindingsAdmin> {
    return firstValueFrom(this.http.get<FindingsAdmin>('/api/admin/findings'));
  }

  save(input: FindingsInput): Promise<FindingsAdmin> {
    return firstValueFrom(this.http.put<FindingsAdmin>('/api/admin/findings', input));
  }

  publish(version: number): Promise<FindingsPublicationResult> {
    return firstValueFrom(
      this.http.post<FindingsPublicationResult>('/api/admin/findings/publish', { version }),
    );
  }

  /** Adresse d'aperçu (jeton de 10 minutes), ouverte sur la section, dans la langue choisie. */
  linkPreview(language: Language): Promise<PreviewLink> {
    return firstValueFrom(
      this.http.get<PreviewLink>('/api/admin/findings/preview', { params: { lang: language } }),
    );
  }
}
