import {
  HttpClient,
  HttpErrorResponse,
  HttpEvent,
  HttpEventType,
  HttpResponse,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, firstValueFrom, map } from 'rxjs';
import { Emplacement, EvenementEnvoi, Media, ModificationMedia, ProblemeApi } from './media.models';

/** Appels des médias : envoi avec progression, lecture, recadrage / descriptions, suppression. */
@Injectable({ providedIn: 'root' })
export class MediaService {
  private readonly http = inject(HttpClient);

  /** Envoie un fichier ; émet la progression puis, à la fin, le média créé (les erreurs sortent en `error`). */
  envoyer(fichier: Blob, nom: string, emplacement: Emplacement): Observable<EvenementEnvoi> {
    const corps = new FormData();
    corps.append('emplacement', emplacement);
    corps.append('fichier', fichier, nom);
    return this.http
      .post<Media>('/api/admin/medias', corps, { reportProgress: true, observe: 'events' })
      .pipe(
        map((evenement) => versEvenement(evenement)),
        filter((evenement): evenement is EvenementEnvoi => evenement !== null),
      );
  }

  lire(id: string): Promise<Media> {
    return firstValueFrom(this.http.get<Media>(`/api/admin/medias/${id}`));
  }

  modifier(id: string, modification: ModificationMedia): Promise<Media> {
    return firstValueFrom(this.http.patch<Media>(`/api/admin/medias/${id}`, modification));
  }

  supprimer(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/api/admin/medias/${id}`));
  }
}

function versEvenement(evenement: HttpEvent<Media>): EvenementEnvoi | null {
  if (evenement.type === HttpEventType.UploadProgress) {
    const pourcent = evenement.total
      ? Math.min(100, Math.round((evenement.loaded / evenement.total) * 100))
      : 0;
    return { type: 'progression', pourcent };
  }
  if (evenement instanceof HttpResponse && evenement.body) {
    return { type: 'termine', media: evenement.body };
  }
  return null;
}

/** Le problème renvoyé par l'API dans une erreur HTTP, s'il y en a un. */
export function problemeDe(erreur: unknown): ProblemeApi | null {
  if (erreur instanceof HttpErrorResponse && erreur.error && typeof erreur.error === 'object') {
    return erreur.error as ProblemeApi;
  }
  return null;
}

/**
 * Message à montrer au bureau : le détail français de l'API s'il existe, sinon un texte adapté à la panne
 * (réseau coupé, serveur indisponible).
 */
export function messageErreur(erreur: unknown): string {
  const probleme = problemeDe(erreur);
  if (probleme?.detail) {
    return probleme.detail;
  }
  if (erreur instanceof HttpErrorResponse && erreur.status === 0) {
    return 'La connexion a été coupée pendant l’envoi.';
  }
  return 'L’envoi a échoué. Réessayez dans un instant.';
}

/** Vrai quand la panne vient du réseau (et non d'un refus de l'API) : l'envoi peut être rejoué tel quel. */
export function estPanneReseau(erreur: unknown): boolean {
  return erreur instanceof HttpErrorResponse && (erreur.status === 0 || erreur.status >= 500);
}
