import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Crop } from 'ui';
import {
  Card,
  CardList,
  CardStatus,
  MemberCard,
  PhotoFraming,
  PhotoStatus,
  RevocationReason,
} from './cards.models';

const CARDS = '/api/admin/cards';
const MEMBERS = '/api/admin/members';

/** Appels de la SPEC 021 (ADMIN et TREASURER ; révocation ADMIN côté API). */
@Injectable({ providedIn: 'root' })
export class CardsService {
  private readonly http = inject(HttpClient);
  /** Avance à chaque génération annulée, même panneau fermé : la liste se recharge. */
  readonly undone = signal(0);
  /** Avance à chaque changement de photo : les vignettes de la liste se rechargent. */
  readonly photoChanges = signal(0);

  list(fiscalYear?: number, status?: CardStatus): Promise<CardList> {
    let params = new HttpParams();
    if (fiscalYear) {
      params = params.set('fiscalYear', fiscalYear);
    }
    if (status) {
      params = params.set('status', status);
    }
    return firstValueFrom(this.http.get<CardList>(CARDS, { params }));
  }

  memberCard(memberId: string): Promise<MemberCard> {
    return firstValueFrom(this.http.get<MemberCard>(`${MEMBERS}/${memberId}/card`));
  }

  generate(memberId: string): Promise<Card> {
    return firstValueFrom(this.http.post<Card>(`${MEMBERS}/${memberId}/cards`, {}));
  }

  reissue(cardId: string): Promise<Card> {
    return firstValueFrom(this.http.post<Card>(`${CARDS}/${cardId}/reissue`, {}));
  }

  /** « Annuler » après une génération (SPEC 021.1). */
  async cancelGeneration(cardId: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${CARDS}/${cardId}`));
    this.undone.update((n) => n + 1);
  }

  revoke(cardId: string, reason: RevocationReason, note: string): Promise<Card> {
    return firstValueFrom(
      this.http.post<Card>(`${CARDS}/${cardId}/revoke`, {
        reason,
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    );
  }

  pdf(cardId: string): Promise<Blob> {
    return firstValueFrom(this.http.get(`${CARDS}/${cardId}/card.pdf`, { responseType: 'blob' }));
  }

  png(cardId: string): Promise<Blob> {
    return firstValueFrom(this.http.get(`${CARDS}/${cardId}/card.png`, { responseType: 'blob' }));
  }

  /** Message WhatsApp prérempli (FR-015) dans la langue choisie, avec le numéro du membre s'il en a un. */
  shareMessage(cardId: string, language: 'fr' | 'ar'): Promise<ShareMessage> {
    return firstValueFrom(
      this.http.get<ShareMessage>(`${CARDS}/${cardId}/share-message`, { params: { language } }),
    );
  }

  sheet(cardIds: string[]): Promise<Blob> {
    return firstValueFrom(
      this.http.post(`${CARDS}/sheet.pdf`, { cardIds }, { responseType: 'blob' }),
    );
  }

  photoUrl(memberId: string): string {
    return `${MEMBERS}/${memberId}/photo`;
  }

  originalPhotoUrl(memberId: string): string {
    return `${MEMBERS}/${memberId}/photo/original`;
  }

  framing(memberId: string): Promise<PhotoFraming> {
    return firstValueFrom(this.http.get<PhotoFraming>(`${MEMBERS}/${memberId}/photo/framing`));
  }

  async uploadPhoto(memberId: string, file: Blob, crop: Crop): Promise<PhotoStatus> {
    const form = new FormData();
    form.append('file', file, 'photo.jpg');
    const params = new HttpParams({ fromObject: { ...crop } });
    const status = await firstValueFrom(
      this.http.put<PhotoStatus>(`${MEMBERS}/${memberId}/photo`, form, { params }),
    );
    this.photoChanges.update((n) => n + 1);
    return status;
  }

  async reframePhoto(memberId: string, crop: Crop): Promise<PhotoStatus> {
    const status = await firstValueFrom(
      this.http.put<PhotoStatus>(`${MEMBERS}/${memberId}/photo/framing`, crop),
    );
    this.photoChanges.update((n) => n + 1);
    return status;
  }

  async removePhoto(memberId: string): Promise<PhotoStatus> {
    const status = await firstValueFrom(
      this.http.delete<PhotoStatus>(`${MEMBERS}/${memberId}/photo`),
    );
    this.photoChanges.update((n) => n + 1);
    return status;
  }

  async undoPhoto(memberId: string, revision: number): Promise<PhotoStatus> {
    const status = await firstValueFrom(
      this.http.post<PhotoStatus>(`${MEMBERS}/${memberId}/photo/undo`, { revision }),
    );
    this.photoChanges.update((n) => n + 1);
    return status;
  }

  /** Export CSV des lignes affichées (SPEC 036). */
  export(ids: string[]): Promise<Blob> {
    return firstValueFrom(this.http.post(`${CARDS}/export.csv`, { ids }, { responseType: 'blob' }));
  }
}

/** Enregistre un fichier reçu de l'API (téléchargement côté navigateur). */
export interface ShareMessage {
  text: string;
  verificationUrl: string;
  /** Indicatif compris, sans « + » (format wa.me) ; nul sans numéro. */
  phone: string | null;
}

/** Adresse WhatsApp (web ou application) vers le membre, ou sans destinataire, avec le message prérempli. */
export function whatsappUrl(message: ShareMessage): string {
  return `https://wa.me/${message.phone ?? ''}?text=${encodeURIComponent(message.text)}`;
}
