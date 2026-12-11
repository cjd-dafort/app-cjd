import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ActivityEntry } from '../dashboard/dashboard.models';

/** Types alignés sur specs/011-tableau-de-bord/contracts/dashboard-api.yaml (journal, administrateurs). */
export interface AuditLogPage {
  items: ActivityEntry[];
  total: number;
  page: number;
  size: number;
}

export interface Author {
  id: string;
  name: string;
}

export interface AuditLogFilter {
  from: string;
  to: string;
  userId: string;
}

@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly http = inject(HttpClient);

  list(filter: AuditLogFilter, page: number, size: number): Promise<AuditLogPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    for (const key of ['from', 'to', 'userId'] as const) {
      if (filter[key]) {
        params = params.set(key, filter[key]);
      }
    }
    return firstValueFrom(this.http.get<AuditLogPage>('/api/admin/audit-log', { params }));
  }

  authors(): Promise<Author[]> {
    return firstValueFrom(this.http.get<Author[]>('/api/admin/audit-log/authors'));
  }
}
