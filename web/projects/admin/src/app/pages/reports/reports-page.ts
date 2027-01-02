import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  UiBadge,
  UiIcon,
  UiMonthBars,
  UiProgressBar,
  UiShareBars,
  UiStatTile,
  formatMru,
} from 'ui';
import { UndoToast } from '../../shared/undo-toast';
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
  pendingDatesNote,
} from './reports.models';
import { DuesSummarySection } from './dues-summary';
import { ExportsCard } from './exports-card';
import { ReportListsDesktop } from './report-lists-desktop';
import { TransparencyCard } from './transparency-card';
import { ReportsService } from './reports.service';

type ReportTab = 'summary' | 'categories' | 'grants' | 'accounts';

const TABS: readonly { id: ReportTab; label: string }[] = [
  { id: 'summary', label: 'Synthèse' },
  { id: 'categories', label: 'Catégories' },
  { id: 'grants', label: 'Subventions' },
  { id: 'accounts', label: 'Soldes par compte' },
];

/**
 * Écran Rapports (US1, maquettes BO-Mobile-Rapports, BO-PC-Rapports et
 * BO-PC-Rapports-Categories) : exercice, quatre chiffres, recettes et dépenses par mois, répartition par catégorie, soldes par compte. Les opérations à valider sont exclues et
 * signalées ; un exercice en cours est provisoire.
 */
@Component({
  selector: 'bo-reports-page',
  imports: [
    DuesSummarySection,
    NgTemplateOutlet,
    ExportsCard,
    ReportListsDesktop,
    TransparencyCard,
    RouterLink,
    UiBadge,
    UiIcon,
    UiMonthBars,
    UiProgressBar,
    UiShareBars,
    UiStatTile,
  ],
  templateUrl: './reports-page.html',
})
export class ReportsPage {
  private readonly service = inject(ReportsService);
  private readonly toast = inject(UndoToast);

  readonly years = signal<YearOption[]>([]);
  readonly year = signal<number | null>(null);
  readonly report = signal<AnnualReport | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly grants = signal<Grant[] | null>(null);
  /** Ordinateur (≥ 1024 px) : graphique large, onglets et listes. */
  readonly wide = signal(false);

  protected readonly formatMru = formatMru;
  protected readonly grantStatus = GRANT_STATUS;
  protected readonly funderName = funderName;
  protected readonly yearOptionLabel = (y: YearOption) =>
    this.wide() ? `Exercice ${y.label}` : yearOptionLabel(y);
  protected readonly tabs = TABS;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = toSignal(this.route.queryParamMap);
  /** Onglet affiché sur ordinateur (SPEC 015.4), donné par `?view=` (SPEC 015.3, FR-003). */
  readonly tab = linkedSignal<ReportTab>(() => {
    const view = this.params()?.get('view');
    return TABS.find((t) => t.id === view)?.id ?? 'summary';
  });
  /** Onglet en liste : elle occupe la hauteur de l'écran, la page ne défile pas (SPEC 011.2). */
  protected readonly listView = computed(() => {
    const tab = this.tab();
    return this.wide() && tab !== 'summary' ? tab : null;
  });
  protected readonly yearState = computed(() => {
    const r = this.report();
    return r ? ` · exercice ${r.closed ? 'clôturé' : 'en cours'}` : '';
  });
  protected readonly grantSummary = (g: Grant) => grantSummary(g, formatMru, '');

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
  protected readonly chartTitle = computed(() => {
    const r = this.report();
    return r ? `Recettes et dépenses par mois, exercice ${r.label}` : '';
  });
  protected readonly pendingNote = computed(() => {
    const n = this.report()?.pendingExpenses ?? 0;
    return `Les opérations à valider sont exclues des rapports (${n} sur cet exercice).`;
  });
  protected readonly datesNote = computed(() => pendingDatesNote(this.report()));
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

  /** Flèches, Début et Fin : l'onglet suivant est choisi et reçoit le focus. */
  protected moveTab(event: KeyboardEvent): void {
    const last = TABS.length - 1;
    const i = TABS.findIndex((t) => t.id === this.tab());
    const next = {
      ArrowRight: i === last ? 0 : i + 1,
      ArrowLeft: i === 0 ? last : i - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    this.choose(TABS[next].id);
    (event.currentTarget as HTMLElement).querySelectorAll('button')[next].focus();
  }

  protected choose(tab: ReportTab): void {
    this.tab.set(tab);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { view: tab === 'summary' ? null : tab },
      replaceUrl: true,
    });
  }

  protected signed(value: number): string {
    return `${value < 0 ? '− ' : value > 0 ? '+ ' : ''}${formatMru(value)}`;
  }

  protected annualReady(): void {
    this.toast.show('Bilan de l’AG (PDF) prêt');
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
