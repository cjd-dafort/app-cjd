import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatMru } from 'ui';
import { cashError } from '../../cash/cash.service';
import { GrantReport, LINE_STATUS, grantPeriod, longDate, shortDate } from '../reports.models';
import { ReportsService } from '../reports.service';

/**
 * Version imprimable du rapport d'une subvention (US3.2 ; impression navigateur, research R-06) : sans coque, mise en
 * page `@media print`, opérations rattachées puis liste des justificatifs référencés. Le bouton « Imprimer » ouvre la
 * boîte d'impression du navigateur (« Enregistrer au format PDF » pour un fichier).
 */
@Component({
  selector: 'bo-grant-print',
  imports: [RouterLink],
  templateUrl: './grant-print.html',
  styles: `
    @media print {
      .no-print {
        display: none !important;
      }
      :host {
        font-size: 11pt;
      }
      table {
        page-break-inside: auto;
      }
      tr {
        page-break-inside: avoid;
      }
    }
  `,
})
export class GrantPrint {
  private readonly service = inject(ReportsService);

  readonly id = input.required<string>();
  readonly report = signal<GrantReport | null>(null);
  readonly error = signal<string | null>(null);

  protected readonly formatMru = formatMru;
  protected readonly shortDate = shortDate;
  protected readonly grantPeriod = grantPeriod;
  protected readonly status = LINE_STATUS;
  protected readonly today = longDate(new Date().toISOString().slice(0, 10));

  async ngOnInit(): Promise<void> {
    try {
      this.report.set(await this.service.grantReport(this.id()));
    } catch (e) {
      this.error.set(cashError(e));
    }
  }

  protected receipts(r: GrantReport) {
    return r.transactions.filter((t) => t.receiptReference !== null);
  }

  protected print(): void {
    window.print();
  }
}
