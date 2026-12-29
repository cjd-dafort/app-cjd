import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DueMessage,
  DueOverview,
  DueReminderDraft,
  DueScale,
  DueScaleCorrectionInput,
  DueScaleCorrectionPreview,
  DueScaleInput,
  DueStatus,
  MemberDetail,
  MemberInput,
  MemberSummary,
  PaymentInput,
  PreferredLanguage,
  RecordedPayment,
  MemberCategory,
} from './dues.models';

const MEMBERS = '/api/admin/members';
const DUES = '/api/admin/dues';

/** Appels du registre et des cotisations (ADMIN et TREASURER ; barème, annulation, anonymisation ADMIN côté API). */
@Injectable({ providedIn: 'root' })
export class DuesService {
  private readonly http = inject(HttpClient);

  /** Adresse du classeur du registre (administrateur) ; le texte cherché n'y entre pas (journaux d'accès). */
  registryExportUrl(status: string | null, category: string | null): string {
    const params = new URLSearchParams(status ? { status } : {});
    if (category) {
      params.set('category', category);
    }
    return `${MEMBERS}/export.xlsx?${params}`;
  }

  members(status?: 'ACTIVE' | 'FORMER'): Promise<MemberSummary[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return firstValueFrom(this.http.get<MemberSummary[]>(MEMBERS, { params }));
  }

  member(id: string): Promise<MemberDetail> {
    return firstValueFrom(this.http.get<MemberDetail>(`${MEMBERS}/${id}`));
  }

  createMember(input: MemberInput): Promise<MemberDetail> {
    return firstValueFrom(this.http.post<MemberDetail>(MEMBERS, input));
  }

  updateMember(id: string, input: MemberInput): Promise<MemberDetail> {
    return firstValueFrom(this.http.patch<MemberDetail>(`${MEMBERS}/${id}`, input));
  }

  deleteMember(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${MEMBERS}/${id}`));
  }

  anonymize(id: string): Promise<MemberDetail> {
    return firstValueFrom(this.http.post<MemberDetail>(`${MEMBERS}/${id}/anonymize`, {}));
  }

  exportMember(id: string): Promise<MemberDetail> {
    return firstValueFrom(this.http.get<MemberDetail>(`${MEMBERS}/${id}/export`));
  }

  overview(
    fiscalYear: number,
    status?: DueStatus | null,
    category?: MemberCategory | null,
  ): Promise<DueOverview> {
    let params = new HttpParams().set('fiscalYear', fiscalYear);
    if (status) {
      params = params.set('status', status);
    }
    if (category) {
      params = params.set('category', category);
    }
    return firstValueFrom(this.http.get<DueOverview>(DUES, { params }));
  }

  exportUrl(
    fiscalYear: number,
    status?: DueStatus | null,
    category?: MemberCategory | null,
    behind = false,
  ): string {
    return (
      `${DUES}/export.csv?fiscalYear=${fiscalYear}` +
      (status ? `&status=${status}` : '') +
      (category ? `&category=${category}` : '') +
      (behind ? '&behind=true' : '')
    );
  }

  scale(fiscalYear: number): Promise<DueScale> {
    return firstValueFrom(this.http.get<DueScale>(`${DUES}/scales/${fiscalYear}`));
  }

  setScale(fiscalYear: number, input: DueScaleInput): Promise<DueScale> {
    return firstValueFrom(this.http.put<DueScale>(`${DUES}/scales/${fiscalYear}`, input));
  }

  previewCorrection(
    fiscalYear: number,
    category: MemberCategory,
    amount: number,
  ): Promise<DueScaleCorrectionPreview> {
    const params = new HttpParams().set('category', category).set('amount', amount);
    return firstValueFrom(
      this.http.get<DueScaleCorrectionPreview>(`${DUES}/scales/${fiscalYear}/correction`, {
        params,
      }),
    );
  }

  correctScale(fiscalYear: number, input: DueScaleCorrectionInput): Promise<DueScale> {
    return firstValueFrom(
      this.http.post<DueScale>(`${DUES}/scales/${fiscalYear}/correction`, input),
    );
  }

  setException(
    memberId: string,
    fiscalYear: number,
    amount: number,
    reason: string,
  ): Promise<void> {
    return firstValueFrom(
      this.http.put<void>(`${DUES}/${memberId}/${fiscalYear}/exception`, { amount, reason }),
    );
  }

  clearException(memberId: string, fiscalYear: number): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${DUES}/${memberId}/${fiscalYear}/exception`));
  }

  pay(memberId: string, fiscalYear: number, input: PaymentInput): Promise<RecordedPayment> {
    return firstValueFrom(
      this.http.post<RecordedPayment>(`${DUES}/${memberId}/${fiscalYear}/payments`, input),
    );
  }

  /** Reçu PDF d'un paiement, lu avec la session (jamais public). */
  receiptUrl(paymentId: string): string {
    return `${DUES}/payments/${paymentId}/receipt.pdf`;
  }

  receipt(paymentId: string): Promise<Blob> {
    return firstValueFrom(this.http.get(this.receiptUrl(paymentId), { responseType: 'blob' }));
  }

  receiptMessage(paymentId: string): Promise<DueMessage> {
    return firstValueFrom(this.http.get<DueMessage>(`${DUES}/payments/${paymentId}/message`));
  }

  reminder(memberId: string, fiscalYear: number): Promise<DueReminderDraft> {
    return firstValueFrom(
      this.http.get<DueReminderDraft>(`${DUES}/${memberId}/${fiscalYear}/reminder`),
    );
  }

  /** Note l'ouverture de WhatsApp ; le texte du message n'est pas transmis. */
  recordReminder(
    memberId: string,
    fiscalYear: number,
    language: PreferredLanguage,
  ): Promise<{ remindedAt: string }> {
    return firstValueFrom(
      this.http.post<{ remindedAt: string }>(`${DUES}/${memberId}/${fiscalYear}/reminders`, {
        language,
      }),
    );
  }

  cancelPayment(paymentId: string, reason: string): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${DUES}/payments/${paymentId}/cancel`, { reason }));
  }
}
