import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuditLogChoices, AuditLogPage, AuditLogQuery, AuditLogSort } from './activity.models';

const BASE = '/api/admin/audit-log';

/** Journal d'activité (SPEC 011.1), réservé aux administrateurs par l'API. */
@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly http = inject(HttpClient);

  list(
    query: AuditLogQuery,
    page: number,
    size: number,
    order?: AuditLogSort,
  ): Promise<AuditLogPage> {
    let params = this.params(query).set('page', page).set('size', size);
    if (order) {
      params = params.set('sort', order.sort).set('direction', order.direction);
    }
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

  /** Identifiants de tout le résultat filtré (« tout sélectionner »). */
  async ids(query: AuditLogQuery, order: AuditLogSort): Promise<number[]> {
    const reply = await firstValueFrom(
      this.http.get<{ ids: number[] }>(`${BASE}/ids`, {
        params: this.params(query).set('sort', order.sort).set('direction', order.direction),
      }),
    );
    return reply.ids;
  }

  /** Excel ou PDF de la liste ou de la sélection (`ids`), dans l'ordre de l'écran. */
  exportList(
    format: 'xlsx' | 'pdf',
    filter: AuditLogQuery,
    order: AuditLogSort,
    ids: number[] | null,
  ): Promise<Blob> {
    return firstValueFrom(
      this.http.post(
        `${BASE}/export.${format}`,
        { filter: this.body(filter), ...order, ids },
        { responseType: 'blob' },
      ),
    );
  }

  private body(query: AuditLogQuery): Record<string, unknown> {
    return Object.fromEntries(Object.entries(query).filter(([, value]) => !!value));
  }

  private params(query: AuditLogQuery): HttpParams {
    let params = new HttpParams();
    for (const key of ['from', 'to', 'userId', 'automatic', 'domain', 'q', 'tab'] as const) {
      if (query[key]) {
        params = params.set(key, query[key]);
      }
    }
    return params;
  }
}
