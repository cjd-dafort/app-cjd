import { Component, Injector, afterNextRender, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatMru } from 'ui';
import { cashError } from '../../cash/cash.service';
import { AnnualReport, longDate, monthLabel, pendingDatesNote } from '../reports.models';
import { ReportsService } from '../reports.service';

/**
 * Bilan de l'exercice pour l'assemblée générale (US5.1 ; impression navigateur, research R-10) : sans coque, en-tête
 * de l'association, chiffres, répartitions, mois, soldes par compte, mention « Exercice non clôturé » si besoin,
 * emplacements de signature du trésorier et du président. La boîte d'impression s'ouvre une fois le bilan affiché.
 */
@Component({
  selector: 'bo-annual-print',
  imports: [RouterLink],
  templateUrl: './annual-print.html',
  styles: `
    @media print {
      .no-print {
        display: none !important;
      }
      :host {
        font-size: 10.5pt;
      }
      section,
      tr {
        page-break-inside: avoid;
      }
    }
  `,
})
export class AnnualPrint {
  private readonly service = inject(ReportsService);
  private readonly injector = inject(Injector);

  /** Paramètre `?year=`. */
  readonly year = input<string | undefined>(undefined);
  readonly report = signal<AnnualReport | null>(null);
  readonly error = signal<string | null>(null);

  protected readonly formatMru = formatMru;
  protected readonly longDate = longDate;
  protected readonly monthLabel = monthLabel;
  protected readonly datesNote = pendingDatesNote;
  protected readonly today = longDate(new Date().toISOString().slice(0, 10));

  async ngOnInit(): Promise<void> {
    try {
      this.report.set(await this.service.annual(Number(this.year())));
      afterNextRender(() => this.print(), { injector: this.injector });
    } catch (e) {
      this.error.set(cashError(e));
    }
  }

  protected signed(value: number): string {
    return (value < 0 ? '−' : '') + formatMru(value);
  }

  protected print(): void {
    window.print();
  }
}
