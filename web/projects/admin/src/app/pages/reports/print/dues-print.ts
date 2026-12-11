import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatMru } from 'ui';
import { cashError } from '../../cash/cash.service';
import { DUE_STATUS_ORDER, DuesSummary, longDate } from '../reports.models';
import { ReportsService } from '../reports.service';

/**
 * Version publique imprimable de l'état des cotisations (US4.2) : sans coque, compteurs et totaux seulement, aucun nom.
 */
@Component({
  selector: 'bo-dues-print',
  imports: [RouterLink],
  styles: `
    @media print {
      .no-print {
        display: none !important;
      }
    }
  `,
  template: `
    <main class="mx-auto flex max-w-[48rem] flex-col gap-5 bg-white p-6 text-ink">
      <div class="no-print flex flex-wrap gap-2">
        <a
          routerLink="/reports"
          class="flex min-h-11 items-center rounded-field border-[1.5px] border-line px-4 font-medium text-navy"
          >← Rapports</a
        >
        <button
          id="dues-print-button"
          type="button"
          class="min-h-11 rounded-field bg-gold px-4 font-bold text-navy"
          (click)="print()"
        >
          Imprimer
        </button>
      </div>
      <div role="alert" class="empty:hidden">
        @if (error(); as e) {
          <p class="rounded-field bg-error-bg p-3 text-error">{{ e }}</p>
        }
      </div>
      @if (summary(); as s) {
        <header class="flex flex-col gap-1 border-b border-line pb-3">
          <p class="text-[13px] text-gray">
            Club des Jeunes de Dafort (C.J.D.) · état établi le {{ today }}
          </p>
          <h1 class="font-heading text-[24px] font-extrabold">
            État des cotisations · exercice {{ s.label }}
          </h1>
        </header>
        <table class="w-full border-collapse text-[14px]">
          <caption class="mb-2 text-start font-bold">
            Membres actifs par statut
          </caption>
          <tbody>
            @for (status of order; track status) {
              <tr class="border-b border-line-soft">
                <th scope="row" class="py-1 text-start font-normal">{{ s.labels[status] }}</th>
                <td class="py-1 text-end tabular-nums">{{ s.counts[status] }}</td>
              </tr>
            }
            <tr class="border-b border-line font-semibold">
              <th scope="row" class="py-1 text-start">Membres actifs</th>
              <td class="py-1 text-end tabular-nums">{{ s.memberCount }}</td>
            </tr>
          </tbody>
        </table>
        <dl id="dues-print-totals" class="flex flex-col gap-1 text-[14px]">
          <div class="flex justify-between">
            <dt>Total encaissé</dt>
            <dd class="font-semibold tabular-nums">{{ formatMru(s.collected) }} MRU</dd>
          </div>
          <div class="flex justify-between">
            <dt>Total dû à ce jour</dt>
            <dd class="font-semibold tabular-nums">
              {{ s.amountKnown ? formatMru(s.expectedToDate) + ' MRU' : '[À CONFIRMER]' }}
            </dd>
          </div>
          <div class="flex justify-between">
            <dt>Total attendu sur l’exercice</dt>
            <dd class="font-semibold tabular-nums">
              {{ s.amountKnown ? formatMru(s.expected) + ' MRU' : '[À CONFIRMER]' }}
            </dd>
          </div>
        </dl>
      } @else if (!error()) {
        <p class="text-gray">Chargement…</p>
      }
    </main>
  `,
})
export class DuesPrint {
  private readonly service = inject(ReportsService);

  /** Paramètre `?year=`. */
  readonly year = input<string | undefined>(undefined);
  readonly summary = signal<DuesSummary | null>(null);
  readonly error = signal<string | null>(null);

  protected readonly order = DUE_STATUS_ORDER;
  protected readonly formatMru = formatMru;
  protected readonly today = longDate(new Date().toISOString().slice(0, 10));

  async ngOnInit(): Promise<void> {
    try {
      this.summary.set(await this.service.dues(Number(this.year())));
    } catch (e) {
      this.error.set(cashError(e));
    }
  }

  protected print(): void {
    window.print();
  }
}
