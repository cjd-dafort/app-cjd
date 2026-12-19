import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DueOverview,
  DueScale,
  DueScaleCorrectionInput,
  DueScaleCorrectionPreview,
  DueScaleInput,
  DueStatus,
  MemberDetail,
  MemberInput,
  MemberSummary,
  PaymentInput,
  MemberCategory,
} from './dues.models';

const MEMBERS = '/api/admin/members';
const DUES = '/api/admin/dues';

/** Appels du registre et des cotisations (ADMIN et TREASURER ; barème, annulation, anonymisation ADMIN côté API). */
@Injectable({ providedIn: 'root' })
export class DuesService {
  private readonly http = inject(HttpClient);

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
  ): string {
    return (
      `${DUES}/export.csv?fiscalYear=${fiscalYear}` +
      (status ? `&status=${status}` : '') +
      (category ? `&category=${category}` : '')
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

  pay(memberId: string, fiscalYear: number, input: PaymentInput): Promise<unknown> {
    return firstValueFrom(this.http.post(`${DUES}/${memberId}/${fiscalYear}/payments`, input));
  }

  cancelPayment(paymentId: string, reason: string): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${DUES}/payments/${paymentId}/cancel`, { reason }));
  }
}
