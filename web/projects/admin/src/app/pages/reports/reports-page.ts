import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiBadge, UiMonthBars, UiProgressBar, UiShareBars, UiStatTile, formatMru } from 'ui';
import { cashError } from '../cash/cash.service';
import {
  AnnualReport,
  GRANT_STATUS,
  Grant,
  YearOption,
  grantSummary,
  firstDay,
  funderName,
  longDate,
  shortDate,
  yearOptionLabel,
} from './reports.models';
import { DuesSummarySection } from './dues-summary';
import { ExportsCard } from './exports-card';
import { TransparencyCard } from './transparency-card';
import { ReportsService } from './reports.service';

/**
 * Écran Rapports (US1, maquettes BO-Mobile-Rapports et BO-PC-Rapports) : exercice, quatre chiffres, recettes et
 * dépenses par mois, répartition par catégorie, soldes par compte. Les opérations à valider sont exclues et
 * signalées ; un exercice en cours est provisoire.
 */
@Component({
  selector: 'bo-reports-page',
  imports: [
    DuesSummarySection,
    ExportsCard,
    TransparencyCard,
    RouterLink,
    UiBadge,
    UiMonthBars,
    UiProgressBar,
    UiShareBars,
    UiStatTile,
  ],
  templateUrl: './reports-page.html',
})
export class ReportsPage {
  private readonly service = inject(ReportsService);

  readonly years = signal<YearOption[]>([]);
  readonly year = signal<number | null>(null);
  readonly report = signal<AnnualReport | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly grants = signal<Grant[] | null>(null);
  /** Ordinateur (≥ 1024 px) : graphique large et tableau des soldes. */
  readonly wide = signal(false);

  protected readonly formatMru = formatMru;
  protected readonly grantStatus = GRANT_STATUS;
  protected readonly funderName = funderName;
  protected readonly yearOptionLabel = yearOptionLabel;
  protected readonly journalUrl = (year: number) => this.service.cashJournalUrl(year);
  protected readonly grantSummary = (g: Grant) =>
    grantSummary(g, formatMru, this.wide() ? ' MRU' : '');

  protected readonly availableDate = computed(() => {
    const r = this.report();
    return r ? longDate(r.availableOn) : '';
  });
  protected readonly availableLabel = computed(() => {
    const r = this.report();
    return r ? `Au ${longDate(r.availableOn)}` : '';
  });
  protected readonly availableWideLabel = computed(() => {
    const r = this.report();
    return r ? `Disponible au ${longDate(r.availableOn)}` : '';
  });
  protected readonly openingLabel = computed(() => {
    const r = this.report();
    return r ? `Au ${shortDate(firstDay(r.year))}` : '';
  });
  protected readonly closingLabel = computed(() => {
    const r = this.report();
    return r ? `Au ${shortDate(r.availableOn)}` : '';
  });
  protected readonly chartTitle = computed(() => {
    const r = this.report();
    return r ? `Recettes et dépenses par mois, exercice ${r.label}` : '';
  });
  protected readonly pendingNote = computed(() => {
    const n = this.report()?.pendingExpenses ?? 0;
    return `Les opérations à valider sont exclues des rapports (${n} sur cet exercice).`;
  });
  protected readonly empty = computed(() => {
    const r = this.report();
    return r !== null && r.transactionCount === 0 && r.accounts.length === 0;
  });

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    void this.loadYears();
    void this.loadGrants();
    effect(() => {
      const year = this.year();
      if (year !== null) {
        untracked(() => void this.load(year));
      }
    });
  }

  changeYear(value: string): void {
    this.year.set(Number(value));
  }

  private async loadYears(): Promise<void> {
    try {
      const years = await this.service.years();
      this.years.set(years);
      this.year.set(years[0]?.year ?? null);
      if (years.length === 0) {
        this.loading.set(false);
      }
    } catch (e) {
      this.error.set(cashError(e));
      this.loading.set(false);
    }
  }

  private async loadGrants(): Promise<void> {
    try {
      this.grants.set(await this.service.grants());
    } catch (e) {
      this.error.set(cashError(e));
    }
  }

  private async load(year: number): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const report = await this.service.annual(year);
      if (this.year() === year) {
        this.report.set(report);
      }
    } catch (e) {
      this.error.set(cashError(e));
    } finally {
      this.loading.set(false);
    }
  }
}
