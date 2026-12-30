import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ListExportFormat } from 'ui';
import { ListQuery } from '../../shared/list/list-state';
import {
  MessageFilter,
  MessageList,
  MessagePatch,
  MessageView,
  StatusChange,
} from './messages.models';

/** Appels de la messagerie (administrateurs et éditeurs ; suppression et export réservés aux administrateurs côté API). */
@Injectable({ providedIn: 'root' })
export class MessagesService {
  private readonly http = inject(HttpClient);

  /** Incrémenté après chaque changement fait dans le détail : la liste se recharge. */
  readonly changes = signal(0);

  list(filter: MessageFilter, search: string, page: number, size = 20): Promise<MessageList> {
    return firstValueFrom(
      this.http.get<MessageList>('/api/admin/messages', {
        params: this.params(filter, search).set('page', page).set('size', size),
      }),
    );
  }

  /** Page du tableau de l'ordinateur : onglet, recherche, profil, langue et tri (SPEC 034). */
  page(query: ListQuery): Promise<MessageList> {
    return firstValueFrom(
      this.http.get<MessageList>('/api/admin/messages', {
        params: this.queryParams(query).set('page', query.page).set('size', query.size),
      }),
    );
  }

  /** Identifiants de tout le résultat, dans l'ordre du tableau. */
  ids(query: ListQuery): Promise<string[]> {
    return firstValueFrom(
      this.http.get<string[]>('/api/admin/messages/ids', { params: this.queryParams(query) }),
    );
  }

  /** Change des statuts ; rend le statut d'avant de chaque message changé. */
  async setStatus(items: StatusChange[]): Promise<StatusChange[]> {
    const reply = await firstValueFrom(
      this.http.put<{ changed: { id: string; previous: StatusChange['status'] }[] }>(
        '/api/admin/messages/status',
        { items },
      ),
    );
    return reply.changed.map((c) => ({ id: c.id, status: c.previous }));
  }

  async deleteAll(ids: string[]): Promise<string[]> {
    const reply = await firstValueFrom(
      this.http.post<{ ids: string[] }>('/api/admin/messages/deletions', { ids }),
    );
    return reply.ids;
  }

  async restore(ids: string[]): Promise<void> {
    await firstValueFrom(this.http.post('/api/admin/messages/restorations', { ids }));
  }

  export(format: ListExportFormat, ids: string[]): Promise<Blob> {
    return firstValueFrom(
      this.http.post(`/api/admin/messages/export.${format}`, { ids }, { responseType: 'blob' }),
    );
  }

  private queryParams(query: ListQuery): HttpParams {
    let params = this.params(query.tab as MessageFilter, query.q)
      .set('sort', query.sort.toUpperCase())
      .set('direction', query.direction);
    for (const [key, value] of Object.entries(query.filters)) {
      if (value) {
        params = params.set(key, value);
      }
    }
    return params;
  }

  /** Ouvre le message : un message « Nouveau » passe à « Lu ». */
  read(id: string): Promise<MessageView> {
    return firstValueFrom(this.http.get<MessageView>(`/api/admin/messages/${id}`));
  }

  patch(id: string, change: MessagePatch): Promise<MessageView> {
    return firstValueFrom(this.http.patch<MessageView>(`/api/admin/messages/${id}`, change));
  }

  async delete(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`/api/admin/messages/${id}`));
  }

  /** Adresse du CSV des messages du filtre courant (téléchargement par un simple lien, avec la session). */
  exportAddress(filter: MessageFilter, search: string): string {
    const query = this.params(filter, search).toString();
    return '/api/admin/messages/export.csv' + (query ? `?${query}` : '');
  }

  private params(filter: MessageFilter, search: string): HttpParams {
    let params = new HttpParams();
    if (filter !== 'ALL') {
      params = params.set('status', filter);
    }
    if (search.trim()) {
      params = params.set('q', search.trim());
    }
    return params;
  }
}
