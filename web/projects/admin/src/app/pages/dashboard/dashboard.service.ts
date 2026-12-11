import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Dashboard } from './dashboard.models';

/** Tableau de bord : une seule requête agrégée (SPEC 011, FR-005 et SC-001). */
@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  read(): Promise<Dashboard> {
    return firstValueFrom(this.http.get<Dashboard>('/api/admin/dashboard'));
  }
}
