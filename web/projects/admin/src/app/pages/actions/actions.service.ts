import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ActionAdmin,
  ActionInput,
  ActionList,
  ActionPublicationResult,
  FeaturedResult,
  Language,
  PreviewLink,
  RestoreResult,
  RevisionPage,
} from './actions.models';

/** Appels des actions (éditeurs et administrateurs ; suppression réservée aux administrateurs côté API). */
@Injectable({ providedIn: 'root' })
export class ActionsService {
  private readonly http = inject(HttpClient);

  /** Incrémenté après chaque changement fait dans l'éditeur : la liste se recharge. */
  readonly changes = signal(0);

  list(): Promise<ActionList> {
    return firstValueFrom(this.http.get<ActionList>('/api/admin/actions'));
  }

  read(id: string): Promise<ActionAdmin> {
    return firstValueFrom(this.http.get<ActionAdmin>(`/api/admin/actions/${id}`));
  }

  create(input: ActionInput): Promise<ActionAdmin> {
    return firstValueFrom(this.http.post<ActionAdmin>('/api/admin/actions', input));
  }

  save(id: string, input: ActionInput): Promise<ActionAdmin> {
    return firstValueFrom(this.http.put<ActionAdmin>(`/api/admin/actions/${id}`, input));
  }

  publish(id: string, version: number): Promise<ActionPublicationResult> {
    return firstValueFrom(
      this.http.post<ActionPublicationResult>(`/api/admin/actions/${id}/publish`, { version }),
    );
  }

  unpublish(id: string, version: number): Promise<ActionAdmin> {
    return firstValueFrom(
      this.http.post<ActionAdmin>(`/api/admin/actions/${id}/unpublish`, { version }),
    );
  }

  /** Met l'action à la une de son année, ou l'en retire : appliqué directement au site (SPEC 006.3). */
  feature(id: string, version: number, featured: boolean): Promise<FeaturedResult> {
    return firstValueFrom(
      this.http.put<FeaturedResult>(`/api/admin/actions/${id}/featured`, { version, featured }),
    );
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/api/admin/actions/${id}`));
  }

  reorder(schoolYear: number, ids: string[]): Promise<void> {
    return firstValueFrom(this.http.put<void>('/api/admin/actions/order', { schoolYear, ids }));
  }

  /** Une page de l'historique (20 versions, de la plus récente à la plus ancienne) ; `before` = dernière vue. */
  revisions(id: string, before?: string): Promise<RevisionPage> {
    return firstValueFrom(
      this.http.get<RevisionPage>(`/api/admin/actions/${id}/revisions`, {
        params: before ? { before } : {},
      }),
    );
  }

  /** Recopie une ancienne version dans la version de travail (rien n'est publié). */
  restore(id: string, revisionId: string, version: number): Promise<RestoreResult> {
    return firstValueFrom(
      this.http.post<RestoreResult>(`/api/admin/actions/${id}/revisions/${revisionId}/restore`, {
        version,
      }),
    );
  }

  /** Adresse d'aperçu (jeton de 10 minutes), ouverte sur la section des actions, dans la langue choisie. */
  linkPreview(id: string, language: Language): Promise<PreviewLink> {
    return firstValueFrom(
      this.http.get<PreviewLink>(`/api/admin/actions/${id}/preview`, {
        params: { lang: language },
      }),
    );
  }

  /** Liste affichée au format Excel ou PDF. */
  export(format: 'xlsx' | 'pdf', ids: readonly string[]): Promise<Blob> {
    return firstValueFrom(
      this.http.post(`/api/admin/actions/export.${format}`, { ids }, { responseType: 'blob' }),
    );
  }

  /** Signale à la liste qu'une action a changé. */
  notifyChange(): void {
    this.changes.update((n) => n + 1);
  }
}
