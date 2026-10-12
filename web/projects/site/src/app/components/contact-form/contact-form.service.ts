import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { Language } from '../../language';
import { URL_API } from '../../settings/settings.service';

/** Les six profils du formulaire (« Vous êtes »), tels que l'API les attend. */
export const PROFILES = [
  'PARENT_OR_STUDENT',
  'FUTURE_VOLUNTEER',
  'DONOR',
  'NGO_OR_FUNDER',
  'COMPANY',
  'PUBLIC_INSTITUTION',
] as const;
export type Profile = (typeof PROFILES)[number];

export interface MessageInput {
  name: string;
  contact: string;
  profile: Profile;
  text: string;
  language: Language;
}

/** Issue d'un envoi : accepté, refusé par champ (422), ou échec (réseau, serveur). */
export type SendResult =
  { kind: 'sent' } | { kind: 'invalid'; fields: string[] } | { kind: 'failed' };

/** Envoi du formulaire de contact (SPEC 009, `POST /api/public/messages`) : sans session ni cookie. */
@Injectable({ providedIn: 'root' })
export class ContactFormService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  send(input: MessageInput): Observable<SendResult> {
    return this.http.post(`${this.base}/api/public/messages`, input).pipe(
      map((): SendResult => ({ kind: 'sent' })),
      catchError((error: HttpErrorResponse) => of(classify(error))),
    );
  }
}

/** 422 avec `errors[]` : un message par champ ; toute autre erreur (réseau, 5xx, 429) est un échec d'envoi. */
export function classify(error: HttpErrorResponse): SendResult {
  const list =
    error.status === 422 ? (error.error as { errors?: { field?: string }[] })?.errors : null;
  const fields = (list ?? []).map((e) => e.field).filter((f): f is string => !!f);
  return fields.length > 0 ? { kind: 'invalid', fields } : { kind: 'failed' };
}
