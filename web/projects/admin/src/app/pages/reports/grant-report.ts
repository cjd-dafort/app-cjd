import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiShareBars, UiStatTile, UiStatusPill, formatMru } from 'ui';
import { cashError } from '../cash/cash.service';
import { GrantReport as Report, LINE_STATUS, grantPeriod, shortDate } from './reports.models';
import { ReportsService } from './reports.service';

/**
 * Rapport d'une subvention pour son bailleur (US3 ; écran sans planche, research R-13) : en-tête chiffré, opérations
 * rattachées (cartes au téléphone, tableau sur ordinateur) avec la référence de leur justificatif, dépenses par
 * catégorie, export CSV et version imprimable. Une opération annulée reste listée mais ne compte pas.
 */
@Component({
  selector: 'bo-grant-report',
  imports: [RouterLink, UiShareBars, UiStatTile, UiStatusPill],
  templateUrl: './grant-report.html',
})
export class GrantReport {
  private readonly service = inject(ReportsService);

  /** Paramètre de route `:id`. */
  readonly id = input.required<string>();

  readonly report = signal<Report | null>(null);
  readonly error = signal<string | null>(null);
  readonly wide = signal(false);

  protected readonly formatMru = formatMru;
  protected readonly shortDate = shortDate;
  protected readonly grantPeriod = grantPeriod;
  protected readonly status = LINE_STATUS;

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
  }

  async ngOnInit(): Promise<void> {
    try {
      this.report.set(await this.service.grantReport(this.id()));
    } catch (e) {
      this.error.set(cashError(e));
    }
  }

  protected exportUrl(): string {
    return this.service.grantReportExportUrl(this.id());
  }

  protected signedAmount(type: string, amount: number): string {
    return (type === 'EXPENSE' ? '−' : '+') + formatMru(amount);
  }
}
