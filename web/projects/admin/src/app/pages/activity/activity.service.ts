import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuditLogChoices, AuditLogPage, AuditLogQuery } from './activity.models';

const BASE = '/api/admin/audit-log';

/** Journal d'activité (SPEC 011.1), réservé aux administrateurs par l'API. */
@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly http = inject(HttpClient);

  list(query: AuditLogQuery, page: number, size: number): Promise<AuditLogPage> {
    const params = this.params(query).set('page', page).set('size', size);
    return firstValueFrom(this.http.get<AuditLogPage>(BASE, { params }));
  }

  choices(): Promise<AuditLogChoices> {
    return firstValueFrom(this.http.get<AuditLogChoices>(`${BASE}/filters`));
  }

  /** Fichier CSV de toutes les activités du filtre ; l'API inscrit l'export au journal. */
  export(query: AuditLogQuery): Promise<Blob> {
    return firstValueFrom(
      this.http.get(`${BASE}/export.csv`, { params: this.params(query), responseType: 'blob' }),
    );
  }

  private params(query: AuditLogQuery): HttpParams {
    let params = new HttpParams();
    for (const key of ['from', 'to', 'userId', 'automatic', 'domain', 'q'] as const) {
      if (query[key]) {
        params = params.set(key, query[key]);
      }
    }
    return params;
  }
}
