import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MessageFilter, MessageList, MessagePatch, MessageView } from './messages.models';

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
