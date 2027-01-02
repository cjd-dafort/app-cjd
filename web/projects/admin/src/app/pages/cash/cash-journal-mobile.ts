import { Component, Injectable, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiAmount, UiIcon, UiIconName, UiStatusPill, statusLabel } from 'ui';
import { SessionService } from '../../auth/session.service';
import {
  AccountList,
  Category,
  DATE_PENDING,
  DATE_PENDING_LABEL,
  JournalFilter,
  TYPE_LABELS,
  TransactionPage,
  TransactionStatus,
  TransactionSummary,
  TransactionType,
  accountTypeLabel,
  fiscalYearLabel,
} from './cash.models';
import { CashService, cashError } from './cash.service';
import { Period, monthName, periodRange } from './cash-periods';
import { shortDate } from './dates';

/** Filtres et journal du téléphone, gardés par la page Caisse pendant une saisie ou un détail. */
@Injectable()
export class CashMobileState {
  private readonly service = inject(CashService);

  readonly journal = signal<TransactionPage | null>(null);
  readonly error = signal<string | null>(null);
  readonly period = signal<Period>('MONTH');
  readonly accountId = signal<string | null>(null);
  readonly categoryId = signal<string | null>(null);
  readonly type = signal<TransactionType | null>(null);
  readonly status = signal<TransactionStatus | typeof DATE_PENDING | null>(null);
  readonly page = signal(0);

  readonly filter = computed<JournalFilter>(() => ({
    ...periodRange(this.period(), new Date()),
    accountId: this.accountId(),
    categoryId: this.categoryId(),
    type: this.type(),
    ...this.statusFilter(),
  }));

  private statusFilter(): JournalFilter {
    const status = this.status();
    return status === DATE_PENDING ? { datePending: 'true' } : { status };
  }

  readonly pages = computed(() => {
    const j = this.journal();
    return j ? Math.max(1, Math.ceil(j.total / j.size)) : 1;
  });

  async load(): Promise<void> {
    try {
      this.journal.set(await this.service.journal(this.filter(), this.page()));
      this.error.set(null);
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  /** Carte de compte : filtre le journal sur ce compte ; un second appui retire le filtre. */
  toggleAccount(id: string): void {
    this.change(this.accountId, this.accountId() === id ? null : id);
  }

  showPending(): void {
    this.showStatus('PENDING');
    queueMicrotask(() => document.getElementById('journal-heading')?.focus());
  }

  /** Un statut sur toutes les dates (bandeau « à valider », lien du tableau de bord). */
  showStatus(status: TransactionStatus | typeof DATE_PENDING): void {
    this.period.set('ALL');
    this.change(this.status, status);
  }

  resetFilters(): void {
    this.period.set('MONTH');
    this.accountId.set(null);
    this.categoryId.set(null);
    this.type.set(null);
    this.change(this.status, null);
  }

  /** Nouveau filtre : retour à la première page. */
  change<T>(target: { set(value: T): void }, value: T): void {
    target.set(value);
    this.page.set(0);
  }
}

/** Caisse au téléphone (SPEC 013, BO-Mobile-Caisse) : disponible, comptes, saisie rapide et journal en cartes. */
@Component({
  selector: 'bo-cash-journal-mobile',
  imports: [RouterLink, UiAmount, UiIcon, UiStatusPill],
  templateUrl: './cash-journal-mobile.html',
  host: { class: 'flex flex-col gap-5' },
})
export class CashJournalMobile {
  private readonly service = inject(CashService);
  protected readonly state = inject(CashMobileState);
  protected readonly isAdmin = inject(SessionService).isAdmin;

  readonly overview = input.required<AccountList>();
  readonly categories = input.required<Category[]>();
  readonly manageAccounts = output<void>();
  readonly manageCategories = output<void>();

  protected readonly typeLabels = TYPE_LABELS;
  protected readonly accountTypeLabel = accountTypeLabel;
  protected readonly statusLabel = statusLabel;
  protected readonly datePending = DATE_PENDING;
  protected readonly datePendingLabel = DATE_PENDING_LABEL;
  protected readonly shortDate = shortDate;
  protected readonly types: TransactionType[] = ['INCOME', 'EXPENSE', 'TRANSFER'];
  protected readonly statuses: TransactionStatus[] = [
    'PENDING',
    'VALIDATED',
    'REJECTED',
    'CANCELLED',
  ];

  protected readonly exportAddress = computed(() =>
    this.service.exportAddress(this.state.filter()),
  );

  /** « Octobre 2026 », « Exercice 2026-2027 », ou le nom du compte choisi (BO-Mobile-Caisse). */
  protected readonly periodLabel = computed(() => {
    const today = new Date();
    switch (this.state.period()) {
      case 'MONTH':
        return monthName(today);
      case 'PREVIOUS_MONTH':
        return monthName(new Date(today.getFullYear(), today.getMonth() - 1, 1));
      case 'FISCAL_YEAR':
        return `Exercice ${fiscalYearLabel(this.overview().fiscalYear)}`;
      default:
        return 'Toutes les dates';
    }
  });

  protected readonly selectedAccountName = computed(
    () => this.overview().accounts.find((a) => a.id === this.state.accountId())?.name ?? null,
  );

  protected readonly activeCount = computed(
    () => this.overview().accounts.filter((a) => a.active).length,
  );

  /** FR-019 : « du mois » pour un mois, sinon « de la période ». */
  protected readonly periodWord = computed(() =>
    this.state.period() === 'MONTH' || this.state.period() === 'PREVIOUS_MONTH'
      ? 'du mois'
      : 'de la période',
  );
  protected readonly balanceLabel = computed(() => `Solde ${this.periodWord()}`);

  protected readonly countLabel = computed(() => {
    const n = this.state.journal()?.total ?? 0;
    return n === 1 ? '1 opération' : `${n} opérations`;
  });

  /**
   * Valeur choisie dans une liste de filtres. Listes natives plutôt que `ngModel` : la page n'embarque pas
   * `@angular/forms` (53 ko) dans son premier rendu (T061, LCP mobile).
   */
  private selected(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  protected filterPeriod(event: Event): void {
    this.state.change(this.state.period, this.selected(event) as Period);
  }

  protected filterAccount(event: Event): void {
    this.state.change(this.state.accountId, this.selected(event) || null);
  }

  protected filterCategory(event: Event): void {
    this.state.change(this.state.categoryId, this.selected(event) || null);
  }

  protected filterType(event: Event): void {
    this.state.change(this.state.type, (this.selected(event) || null) as TransactionType | null);
  }

  protected filterStatus(event: Event): void {
    const status = this.selected(event);
    // Date provisoire : celle du jour de la reprise, quel que soit le mois affiché.
    if (status === DATE_PENDING) {
      this.state.showStatus(status);
      return;
    }
    this.state.change(this.state.status, (status || null) as TransactionStatus | null);
  }

  protected icon(t: TransactionSummary): UiIconName {
    return t.type === 'TRANSFER' ? 'transfer' : t.signedAmount >= 0 ? 'arrow-up' : 'arrow-down';
  }

  protected dotClass(t: TransactionSummary): string {
    return t.type === 'TRANSFER'
      ? 'bg-blue-soft text-blue'
      : t.signedAmount >= 0
        ? 'bg-success-bg text-success'
        : 'bg-line text-ink';
  }

  protected accountsOf(t: TransactionSummary): string {
    return t.targetAccountName ? `${t.accountName} → ${t.targetAccountName}` : t.accountName;
  }

  protected selectionBalance(): number {
    const j = this.state.journal();
    return j ? j.incomeTotal - j.expenseTotal : 0;
  }
}
