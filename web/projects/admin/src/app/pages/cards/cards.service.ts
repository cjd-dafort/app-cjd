import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DueStatus, MemberCategory } from '../dues/dues.models';
import {
  Card,
  CardList,
  CardState,
  CardStatus,
  MemberCard,
  RevocationReason,
} from './cards.models';

const CARDS = '/api/admin/cards';
const MEMBERS = '/api/admin/members';

/** Appels de la SPEC 021 (ADMIN et TREASURER ; révocation ADMIN côté API). */
@Injectable({ providedIn: 'root' })
export class CardsService {
  private readonly http = inject(HttpClient);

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

  revoke(cardId: string, reason: RevocationReason): Promise<Card> {
    return firstValueFrom(this.http.post<Card>(`${CARDS}/${cardId}/revoke`, { reason }));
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

  uploadPhoto(
    memberId: string,
    file: Blob,
    square: { x: number; y: number; size: number },
  ): Promise<{ hasPhoto: boolean }> {
    const form = new FormData();
    form.append('file', file, 'photo.jpg');
    const params = new HttpParams()
      .set('x', Math.round(square.x))
      .set('y', Math.round(square.y))
      .set('size', Math.round(square.size));
    return firstValueFrom(
      this.http.put<{ hasPhoto: boolean }>(`${MEMBERS}/${memberId}/photo`, form, { params }),
    );
  }

  removePhoto(memberId: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${MEMBERS}/${memberId}/photo`));
  }

  /** Export CSV de la liste (SPEC 036). */
  exportUrl(
    state: CardState | null,
    category: MemberCategory | null,
    due: DueStatus | null,
  ): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ state, category, dueStatus: due })) {
      if (value) {
        params.set(key, value);
      }
    }
    return `/api/admin/cards/export.csv${params.size ? `?${params}` : ''}`;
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
