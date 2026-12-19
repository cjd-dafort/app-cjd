import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Me } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';

/** Session ouverte du compte (contrat specs/001.2-mon-compte/contracts/account-api.yaml). */
export interface AccountSession {
  id: string;
  /** Appareil et navigateur ; vide quand rien n'est reconnu (libellé générique côté écran). */
  device: string;
  lastActivity: string;
  createdAt?: string;
  current: boolean;
}

/** Appels de l'écran « Mon compte » (SPEC 001.2). */
@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionService);

  me(): Promise<Me> {
    return firstValueFrom(this.http.get<Me>('/api/auth/me'));
  }

  /** Renomme le compte puis met à jour l'utilisateur courant (avatar et menus suivent). */
  async rename(name: string): Promise<Me> {
    await this.session.load();
    const me = await firstValueFrom(this.http.patch<Me>('/api/auth/me', { name }));
    this.session.replaceUser(me);
    return me;
  }

  sessions(): Promise<AccountSession[]> {
    return firstValueFrom(this.http.get<AccountSession[]>('/api/auth/me/sessions'));
  }

  async revokeOne(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/auth/me/sessions/${encodeURIComponent(id)}`));
  }

  async revokeOthers(): Promise<void> {
    await firstValueFrom(this.http.delete('/api/auth/me/sessions', { params: { others: 'true' } }));
  }
}
