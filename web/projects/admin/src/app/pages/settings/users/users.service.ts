import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ListExportFormat } from 'ui';
import { Role } from '../../../auth/auth.models';
import { Invitation, RolePermission, User } from './users.models';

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

  /** Matrice en lecture seule, telle que l'API l'applique (SPEC 001.4). */
  roles(): Promise<RolePermission[]> {
    return firstValueFrom(this.http.get<RolePermission[]>('/api/admin/roles'));
  }

  /** Lignes affichées, dans leur ordre ; `null` : tout. */
  exportUsers(format: ListExportFormat, ids: readonly string[] | null): Promise<Blob> {
    return this.download(`/api/admin/users/export.${format}`, ids ? { ids } : {});
  }

  exportRoles(format: ListExportFormat, keys: readonly string[]): Promise<Blob> {
    return this.download(`/api/admin/roles/export.${format}`, { keys });
  }

  private download(url: string, body: object): Promise<Blob> {
    return firstValueFrom(this.http.post(url, body, { responseType: 'blob' }));
  }
}
