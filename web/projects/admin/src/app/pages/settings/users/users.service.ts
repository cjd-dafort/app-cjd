import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Role } from '../../../auth/auth.models';
import { Invitation, User } from './users.models';

/** Appels de gestion des utilisateurs (réservés aux administrateurs côté API). */
@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);

  list(): Promise<User[]> {
    return firstValueFrom(this.http.get<User[]>('/api/admin/users'));
  }

  invite(invitation: Invitation): Promise<User> {
    return firstValueFrom(this.http.post<User>('/api/admin/users', invitation));
  }

  changeRole(id: string, role: Role): Promise<User> {
    return firstValueFrom(this.http.patch<User>(`/api/admin/users/${id}`, { role }));
  }

  disable(id: string): Promise<User> {
    return firstValueFrom(this.http.patch<User>(`/api/admin/users/${id}`, { status: 'DISABLED' }));
  }

  reactivate(id: string): Promise<User> {
    return firstValueFrom(this.http.patch<User>(`/api/admin/users/${id}`, { status: 'ACTIVE' }));
  }

  /** Ferme toutes les sessions du compte (SPEC 001.3). */
  revokeSessions(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/api/admin/users/${id}/sessions`));
  }

  returnInvitation(id: string): Promise<void> {
    return firstValueFrom(this.http.post<void>(`/api/admin/users/${id}/invitation`, {}));
  }
}
