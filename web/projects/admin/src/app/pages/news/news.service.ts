import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Language, NewsAdmin, NewsInput, SharePreview } from './news.models';

/** Appels des actualités (éditeurs et administrateurs). */
@Injectable({ providedIn: 'root' })
export class NewsService {
  private readonly http = inject(HttpClient);

  /** Incrémenté après chaque changement fait dans l'éditeur : la liste se recharge. */
  readonly changes = signal(0);

  list(): Promise<NewsAdmin[]> {
    return firstValueFrom(this.http.get<NewsAdmin[]>('/api/admin/news'));
  }

  read(id: string): Promise<NewsAdmin> {
    return firstValueFrom(this.http.get<NewsAdmin>(`/api/admin/news/${id}`));
  }

  create(input: NewsInput): Promise<NewsAdmin> {
    return firstValueFrom(this.http.post<NewsAdmin>('/api/admin/news', input));
  }

  save(id: string, input: NewsInput): Promise<NewsAdmin> {
    return firstValueFrom(this.http.put<NewsAdmin>(`/api/admin/news/${id}`, input));
  }

  /** `publish`, `unpublish`, `unschedule` ou `discard-draft`. */
  act(
    id: string,
    action: 'publish' | 'unpublish' | 'unschedule' | 'discard-draft',
    version: number,
  ): Promise<NewsAdmin> {
    return firstValueFrom(
      this.http.post<NewsAdmin>(`/api/admin/news/${id}/${action}`, { version }),
    );
  }

  schedule(id: string, version: number, scheduledFor: string): Promise<NewsAdmin> {
    return firstValueFrom(
      this.http.post<NewsAdmin>(`/api/admin/news/${id}/schedule`, { version, scheduledFor }),
    );
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/api/admin/news/${id}`));
  }

  sharePreview(id: string, language: Language): Promise<SharePreview> {
    return firstValueFrom(
      this.http.get<SharePreview>(`/api/admin/news/${id}/share-preview`, {
        params: { lang: language },
      }),
    );
  }

  /** HTML nettoyé du texte enrichi, rendu comme sur le site. */
  async renderBody(markdown: string): Promise<string> {
    const response = await firstValueFrom(
      this.http.post<{ html: string }>('/api/admin/news/preview-body', { markdown }),
    );
    return response.html;
  }

  /** Liste affichée, dans son ordre, au format Excel ou PDF. */
  export(format: 'xlsx' | 'pdf', ids: readonly string[]): Promise<Blob> {
    return firstValueFrom(
      this.http.post(`/api/admin/news/export.${format}`, { ids }, { responseType: 'blob' }),
    );
  }

  notifyChange(): void {
    this.changes.update((n) => n + 1);
  }
}
