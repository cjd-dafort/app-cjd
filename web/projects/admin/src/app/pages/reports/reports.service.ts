import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AllocatableFilter,
  AllocatablePage,
  Allocation,
  AllocationOptions,
  AnnualReport,
  DuesSummary,
  Grant,
  GrantFilter,
  GrantInput,
  GrantReport,
  YearOption,
  firstDay,
  TransparencyDraft,
  TransparencyEditor,
  TransparencyStatus,
  lastDay,
} from './reports.models';

const REPORTS = '/api/admin/reports';
const GRANTS = '/api/admin/grants';
const ALLOCATIONS = '/api/admin/allocations';
const TRANSPARENCY = '/api/admin/transparency';

/** Appels des rapports financiers (ADMIN et TREASURER ; synthèse publique écrite par ADMIN côté API). */
@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly http = inject(HttpClient);

  years(): Promise<YearOption[]> {
    return firstValueFrom(this.http.get<YearOption[]>(`${REPORTS}/years`));
  }

  annual(year: number): Promise<AnnualReport> {
    return firstValueFrom(
      this.http.get<AnnualReport>(`${REPORTS}/annual`, {
        params: new HttpParams().set('year', year),
      }),
    );
  }

  grants(status: GrantFilter = 'ONGOING'): Promise<Grant[]> {
    return firstValueFrom(
      this.http.get<Grant[]>(GRANTS, { params: new HttpParams().set('status', status) }),
    );
  }

  grant(id: string): Promise<Grant> {
    return firstValueFrom(this.http.get<Grant>(`${GRANTS}/${id}`));
  }

  createGrant(input: GrantInput): Promise<Grant> {
    return firstValueFrom(this.http.post<Grant>(GRANTS, input));
  }

  updateGrant(id: string, input: GrantInput): Promise<Grant> {
    return firstValueFrom(this.http.put<Grant>(`${GRANTS}/${id}`, input));
  }

  deleteGrant(grant: Grant): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${GRANTS}/${grant.id}`, {
        params: new HttpParams().set('version', grant.version),
      }),
    );
  }

  attachAgreement(id: string, file: File): Promise<Grant> {
    const body = new FormData();
    body.append('file', file);
    return firstValueFrom(this.http.put<Grant>(`${GRANTS}/${id}/agreement`, body));
  }

  agreementUrl(id: string): string {
    return `${GRANTS}/${id}/agreement`;
  }

  allocationOptions(): Promise<AllocationOptions> {
    return firstValueFrom(this.http.get<AllocationOptions>(`${ALLOCATIONS}/options`));
  }

  allocation(transactionId: string): Promise<Allocation> {
    return firstValueFrom(this.http.get<Allocation>(`${ALLOCATIONS}/${transactionId}`));
  }

  allocate(
    transactionId: string,
    grantId: string | null,
    actionId: string | null,
    version: number | null,
  ): Promise<Allocation> {
    return firstValueFrom(
      this.http.put<Allocation>(`${ALLOCATIONS}/${transactionId}`, { grantId, actionId, version }),
    );
  }

  grantReport(id: string): Promise<GrantReport> {
    return firstValueFrom(this.http.get<GrantReport>(`${GRANTS}/${id}/report`));
  }

  allocatable(id: string, filter: AllocatableFilter): Promise<AllocatablePage> {
    let params = new HttpParams().set('allDates', filter.allDates);
    if (filter.q) {
      params = params.set('q', filter.q);
    }
    if (filter.type) {
      params = params.set('type', filter.type);
    }
    return firstValueFrom(
      this.http.get<AllocatablePage>(`${GRANTS}/${id}/allocatable`, { params }),
    );
  }

  /** Rattache toutes les opérations, ou aucune ; renvoie le rapport à jour. */
  allocateAll(id: string, transactionIds: string[]): Promise<GrantReport> {
    return firstValueFrom(
      this.http.post<GrantReport>(`${GRANTS}/${id}/allocations`, { transactionIds }),
    );
  }

  /** Rapport du bailleur en fichier ; chaque export est inscrit au journal par l'API. */
  grantReportFile(id: string, format: 'pdf' | 'xlsx'): Promise<Blob> {
    return firstValueFrom(
      this.http.get(`${GRANTS}/${id}/report.${format}`, { responseType: 'blob' }),
    );
  }

  /** Lignes d'une liste des rapports, dans l'ordre de l'écran (SPEC 015.3) ; l'export est journalisé par l'API. */
  reportListExport(
    list: 'categories' | 'grants' | 'accounts',
    format: 'xlsx' | 'pdf',
    year: number,
    ids: string[],
  ): Promise<Blob> {
    return firstValueFrom(
      this.http.post(
        `${REPORTS}/${list}/export.${format}`,
        { ids },
        { params: new HttpParams().set('year', year), responseType: 'blob' },
      ),
    );
  }

  dues(year: number): Promise<DuesSummary> {
    return firstValueFrom(
      this.http.get<DuesSummary>(`${REPORTS}/dues`, { params: new HttpParams().set('year', year) }),
    );
  }

  duesExportUrl(year: number): string {
    return `${REPORTS}/dues/export.csv?year=${year}`;
  }

  /** Export nominatif des cotisations (SPEC 014/022), réservé au bureau. */
  duesByMemberUrl(year: number): string {
    return `/api/admin/dues/export.csv?fiscalYear=${year}`;
  }

  annualExportUrl(year: number): string {
    return `${REPORTS}/annual/export.csv?year=${year}`;
  }

  /** Journal de la caisse (SPEC 013) filtré sur l'exercice ; l'export existant est déjà journalisé. */
  cashJournalUrl(year: number): string {
    return `/api/admin/cashbook/transactions/export.csv?from=${firstDay(year)}&to=${lastDay(year)}`;
  }

  transparencyStatuses(): Promise<TransparencyStatus[]> {
    return firstValueFrom(this.http.get<TransparencyStatus[]>(TRANSPARENCY));
  }

  transparency(year: number): Promise<TransparencyEditor> {
    return firstValueFrom(this.http.get<TransparencyEditor>(`${TRANSPARENCY}/${year}`));
  }

  saveTransparency(year: number, draft: TransparencyDraft): Promise<TransparencyEditor> {
    return firstValueFrom(this.http.put<TransparencyEditor>(`${TRANSPARENCY}/${year}`, draft));
  }

  previewTransparency(year: number): Promise<{ token: string; expiresAt: string; url: string }> {
    return firstValueFrom(
      this.http.post<{ token: string; expiresAt: string; url: string }>(
        `${TRANSPARENCY}/${year}/preview`,
        {},
      ),
    );
  }

  publishTransparency(
    year: number,
    version: number,
    figuresToken: string,
  ): Promise<TransparencyEditor> {
    return firstValueFrom(
      this.http.post<TransparencyEditor>(`${TRANSPARENCY}/${year}/publish`, {
        version,
        figuresToken,
      }),
    );
  }

  unpublishTransparency(year: number, version: number): Promise<TransparencyEditor> {
    return firstValueFrom(
      this.http.post<TransparencyEditor>(`${TRANSPARENCY}/${year}/unpublish`, { version }),
    );
  }
}
