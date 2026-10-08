import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Role } from '../../../auth/auth.models';
import { Invitation, Utilisateur } from './utilisateurs.models';

/** Appels de gestion des utilisateurs (réservés aux administrateurs côté API). */
@Injectable({ providedIn: 'root' })
export class UtilisateursService {
  private readonly http = inject(HttpClient);

  lister(): Promise<Utilisateur[]> {
    return firstValueFrom(this.http.get<Utilisateur[]>('/api/admin/utilisateurs'));
  }

  inviter(invitation: Invitation): Promise<Utilisateur> {
    return firstValueFrom(this.http.post<Utilisateur>('/api/admin/utilisateurs', invitation));
  }

  changerRole(id: string, role: Role): Promise<Utilisateur> {
    return firstValueFrom(this.http.patch<Utilisateur>(`/api/admin/utilisateurs/${id}`, { role }));
  }

  desactiver(id: string): Promise<Utilisateur> {
    return firstValueFrom(
      this.http.patch<Utilisateur>(`/api/admin/utilisateurs/${id}`, { statut: 'DESACTIVE' }),
    );
  }

  reactiver(id: string): Promise<Utilisateur> {
    return firstValueFrom(
      this.http.patch<Utilisateur>(`/api/admin/utilisateurs/${id}`, { statut: 'ACTIF' }),
    );
  }

  renvoyerInvitation(id: string): Promise<void> {
    return firstValueFrom(this.http.post<void>(`/api/admin/utilisateurs/${id}/invitation`, {}));
  }
}
