import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AnnualReport, YearOption } from './reports.models';

const REPORTS = '/api/admin/reports';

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
}
