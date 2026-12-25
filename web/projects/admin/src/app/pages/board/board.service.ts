import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  Audience,
  AudienceInput,
  AudienceKey,
  BoardMember,
  BoardMemberInput,
  MemberStatus,
  Partner,
  PartnerInput,
} from './board.models';

/** Appels du bureau, des partenaires et des publics (suppression et écriture des publics : administrateurs, côté API). */
@Injectable({ providedIn: 'root' })
export class BoardService {
  private readonly http = inject(HttpClient);

  /** Incrémenté après chaque changement : l'écran se recharge. */
  readonly changes = signal(0);

  /** Message laissé par une page (membre, partenaire) à afficher au retour sur la liste. */
  readonly notice = signal<string | null>(null);

  partner(id: string): Promise<Partner> {
    return firstValueFrom(this.http.get<Partner>(`/api/admin/partners/${id}`));
  }

  member(id: string): Promise<BoardMember> {
    return firstValueFrom(this.http.get<BoardMember>(`/api/admin/board-members/${id}`));
  }

  members(status: MemberStatus): Promise<BoardMember[]> {
    return firstValueFrom(
      this.http.get<BoardMember[]>('/api/admin/board-members', { params: { status } }),
    );
  }

  createMember(input: BoardMemberInput): Promise<BoardMember> {
    return firstValueFrom(this.http.post<BoardMember>('/api/admin/board-members', input));
  }

  saveMember(id: string, input: BoardMemberInput): Promise<BoardMember> {
    return firstValueFrom(this.http.put<BoardMember>(`/api/admin/board-members/${id}`, input));
  }

  changeStatus(id: string, status: MemberStatus, version: number): Promise<BoardMember> {
    return firstValueFrom(
      this.http.put<BoardMember>(`/api/admin/board-members/${id}/status`, { status, version }),
    );
  }

  deleteMember(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/api/admin/board-members/${id}`));
  }

  reorderMembers(ids: string[]): Promise<void> {
    return firstValueFrom(this.http.put<void>('/api/admin/board-members/order', { ids }));
  }

  partners(): Promise<Partner[]> {
    return firstValueFrom(this.http.get<Partner[]>('/api/admin/partners'));
  }

  createPartner(input: PartnerInput): Promise<Partner> {
    return firstValueFrom(this.http.post<Partner>('/api/admin/partners', input));
  }

  savePartner(id: string, input: PartnerInput): Promise<Partner> {
    return firstValueFrom(this.http.put<Partner>(`/api/admin/partners/${id}`, input));
  }

  deletePartner(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/api/admin/partners/${id}`));
  }

  reorderPartners(ids: string[]): Promise<void> {
    return firstValueFrom(this.http.put<void>('/api/admin/partners/order', { ids }));
  }

  audiences(): Promise<Audience[]> {
    return firstValueFrom(this.http.get<Audience[]>('/api/admin/audiences'));
  }

  saveAudience(key: AudienceKey, input: AudienceInput): Promise<Audience> {
    return firstValueFrom(this.http.put<Audience>(`/api/admin/audiences/${key}`, input));
  }
}
