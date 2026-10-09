import {
  HttpClient,
  HttpErrorResponse,
  HttpEvent,
  HttpEventType,
  HttpResponse,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, firstValueFrom, map } from 'rxjs';
import { Slot, EventUpload, Media, ModificationMedia, ProblemApi } from './media.models';

/** Appels des médias : envoi avec progression, lecture, recadrage / descriptions, suppression. */
@Injectable({ providedIn: 'root' })
export class MediaService {
  private readonly http = inject(HttpClient);

  /** Envoie un fichier ; émet la progression puis, à la fin, le média créé (les erreurs sortent en `error`). */
  send(file: Blob, name: string, slot: Slot): Observable<EventUpload> {
    const body = new FormData();
    body.append('slot', slot);
    body.append('file', file, name);
    return this.http
      .post<Media>('/api/admin/media', body, { reportProgress: true, observe: 'events' })
      .pipe(
        map((event) => toEvent(event)),
        filter((event): event is EventUpload => event !== null),
      );
  }

  read(id: string): Promise<Media> {
    return firstValueFrom(this.http.get<Media>(`/api/admin/media/${id}`));
  }

  modify(id: string, modification: ModificationMedia): Promise<Media> {
    return firstValueFrom(this.http.patch<Media>(`/api/admin/media/${id}`, modification));
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/api/admin/media/${id}`));
  }
}

function toEvent(event: HttpEvent<Media>): EventUpload | null {
  if (event.type === HttpEventType.UploadProgress) {
    const percent = event.total ? Math.min(100, Math.round((event.loaded / event.total) * 100)) : 0;
    return { type: 'progress', percent };
  }
  if (event instanceof HttpResponse && event.body) {
    return { type: 'finished', media: event.body };
  }
  return null;
}

/** Le problème renvoyé par l'API dans une erreur HTTP, s'il y en a un. */
export function problemDe(error: unknown): ProblemApi | null {
  if (error instanceof HttpErrorResponse && error.error && typeof error.error === 'object') {
    return error.error as ProblemApi;
  }
  return null;
}

/**
 * Message à montrer au bureau : le détail français de l'API s'il existe, sinon un texte adapté à la panne
 * (réseau coupé, serveur indisponible).
 */
export function messageError(error: unknown): string {
  const problem = problemDe(error);
  if (problem?.detail) {
    return problem.detail;
  }
  if (error instanceof HttpErrorResponse && error.status === 0) {
    return 'La connexion a été coupée pendant l’envoi.';
  }
  return 'L’envoi a échoué. Réessayez dans un instant.';
}

/** Vrai quand la panne vient du réseau (et non d'un refus de l'API) : l'envoi peut être rejoué tel quel. */
export function isOutageNetwork(error: unknown): boolean {
  return error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500);
}
