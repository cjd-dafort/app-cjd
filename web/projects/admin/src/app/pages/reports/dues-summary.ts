import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiDueStatusPill, formatMru } from 'ui';
import { cashError } from '../cash/cash.service';
import { DUE_STATUS_ORDER, DuesSummary } from './reports.models';
import { ReportsService } from './reports.service';

/**
 * État des cotisations de l'exercice (US4 ; bloc de l'écran Rapports sans planche, research R-13) : membres par statut,
 * encaissé, dû à ce jour, attendu. Aucun nom n'est jamais chargé ici. « Version publique » retire les accès au suivi
 * nominatif et propose l'export CSV et l'impression des seuls compteurs et totaux.
 */
@Component({
  selector: 'bo-dues-summary',
  imports: [RouterLink, UiDueStatusPill],
  template: `
    <section
      id="reports-dues"
      aria-labelledby="reports-dues-title"
      class="flex flex-col gap-3 rounded-card border border-line bg-white p-4 lg:px-5 lg:py-[18px]"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="reports-dues-title" class="text-base font-semibold">État des cotisations</h2>
        <label class="flex min-h-11 cursor-pointer items-center gap-2 text-[14px] font-medium">
          <input
            id="reports-dues-public"
            type="checkbox"
            class="size-5 accent-navy"
            [checked]="publicVersion()"
            (change)="publicVersion.set($any($event.target).checked)"
          />
          Version publique
        </label>
      </div>
      <div role="alert" class="empty:hidden">
        @if (error(); as e) {
          <p class="rounded-field bg-error-bg p-3 text-[14px] text-error">{{ e }}</p>
        }
      </div>
      @if (summary(); as s) {
        <ul class="grid grid-cols-2 gap-2 lg:grid-cols-5" aria-label="Membres actifs par statut">
          @for (status of order; track status) {
            <li
              class="flex flex-col items-start gap-1.5 rounded-field bg-neutral-bg p-3"
              [attr.data-status]="status"
            >
              <ui-due-status [status]="status" />
              <span class="text-[22px] font-bold tabular-nums">{{ s.counts[status] }}</span>
            </li>
          }
        </ul>
        <dl class="grid gap-x-6 gap-y-1 text-[14px] lg:grid-cols-4">
          <div class="flex justify-between gap-2 lg:flex-col">
            <dt class="text-gray">Membres actifs</dt>
            <dd id="reports-dues-members" class="font-semibold tabular-nums">
              {{ s.memberCount }}
            </dd>
          </div>
          <div class="flex justify-between gap-2 lg:flex-col">
            <dt class="text-gray">Total encaissé</dt>
            <dd id="reports-dues-collected" class="font-semibold tabular-nums">
              {{ formatMru(s.collected) }} MRU
            </dd>
          </div>
          <div class="flex justify-between gap-2 lg:flex-col">
            <dt class="text-gray">Dû à ce jour</dt>
            <dd class="font-semibold tabular-nums">
              {{ s.amountKnown ? formatMru(s.expectedToDate) + ' MRU' : '[À CONFIRMER]' }}
            </dd>
          </div>
          <div class="flex justify-between gap-2 lg:flex-col">
            <dt class="text-gray">Attendu sur l’exercice</dt>
            <dd id="reports-dues-expected" class="font-semibold tabular-nums">
              {{ s.amountKnown ? formatMru(s.expected) + ' MRU' : '[À CONFIRMER]' }}
            </dd>
          </div>
        </dl>
        @if (!s.amountKnown) {
          <p class="text-[13px] text-warning">
            Le montant de la cotisation de cet exercice n’est pas encore fixé.
          </p>
        }
        <div class="flex flex-wrap gap-2">
          @if (publicVersion()) {
            <a
              id="reports-dues-export"
              [href]="exportUrl()"
              download
              class="flex min-h-11 items-center rounded-field border-[1.5px] border-line bg-white px-4 font-medium text-navy"
              >Exporter la version publique (CSV)</a
            >
            <a
              id="reports-dues-print"
              routerLink="/reports/dues/print"
              [queryParams]="{ year: year() }"
              class="flex min-h-11 items-center rounded-field border-[1.5px] border-line bg-white px-4 font-medium text-navy"
              >Imprimer la version publique</a
            >
          } @else {
            <a
              id="reports-dues-detail"
              routerLink="/dues"
              class="flex min-h-11 items-center rounded-field border-[1.5px] border-line bg-white px-4 font-medium text-navy"
              >Suivi par membre</a
            >
          }
        </div>
      } @else if (!error()) {
        <p class="text-[14px] text-gray">Chargement…</p>
      }
    </section>
  `,
})
export class DuesSummarySection {
  private readonly service = inject(ReportsService);

  /** Année de début de l'exercice. */
  readonly year = input.required<number>();

  readonly summary = signal<DuesSummary | null>(null);
  readonly error = signal<string | null>(null);
  readonly publicVersion = signal(false);

  protected readonly order = DUE_STATUS_ORDER;
  protected readonly formatMru = formatMru;

  constructor() {
    effect(() => {
      const year = this.year();
      untracked(() => void this.load(year));
    });
  }

  protected exportUrl(): string {
    return this.service.duesExportUrl(this.year());
  }

  private async load(year: number): Promise<void> {
    this.summary.set(null);
    this.error.set(null);
    try {
      this.summary.set(await this.service.dues(year));
    } catch (e) {
      this.error.set(cashError(e));
    }
  }
}
