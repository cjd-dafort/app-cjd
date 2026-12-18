import {
  DestroyRef,
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, RouterLink, RouterOutlet } from '@angular/router';
import { UiAmount, UiIcon, UiIconName, UiStatusPill, statusLabel } from 'ui';
import { SessionService } from '../../auth/session.service';
import { AccountsDialog } from './accounts-dialog';
import { CategoriesDialog } from './categories-dialog';
import {
  AccountList,
  Category,
  JournalFilter,
  TransactionPage,
  TransactionStatus,
  TransactionSummary,
  TransactionType,
  TYPE_LABELS,
  accountTypeLabel,
  fiscalYearLabel,
} from './cash.models';
import { CashService, cashError } from './cash.service';
import { shortDate, today } from './dates';
import { seriesOf, viewerItems, viewerOperation } from './receipt-viewer-data';
import { BoReceiptViewer } from '../../shared/bo-receipt-viewer/bo-receipt-viewer';
import {
  ReceiptViewerItem,
  ReceiptViewerOperation,
} from '../../shared/bo-receipt-viewer/receipt-viewer.models';

/** Période du journal : mois en cours, mois précédent, exercice en cours ou tout. */
export type Period = 'MONTH' | 'PREVIOUS_MONTH' | 'FISCAL_YEAR' | 'ALL';

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

function iso(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Bornes de la période, calculées à la date du jour (l'exercice commence le 1er septembre). */
export function periodRange(
  period: Period,
  today: Date,
): { from: string | null; to: string | null } {
  const y = today.getFullYear();
  const m = today.getMonth();
  switch (period) {
    case 'MONTH':
      return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) };
    case 'PREVIOUS_MONTH':
      return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) };
    case 'FISCAL_YEAR': {
      const start = m >= 8 ? y : y - 1;
      return { from: iso(new Date(start, 8, 1)), to: iso(new Date(start + 1, 7, 31)) };
    }
    default:
      return { from: null, to: null };
  }
}

/**
 * Caisse (SPEC 013, planches BO-Mobile-Caisse et BO-PC-Caisse) : total disponible, comptes, dépenses à valider et
 * journal filtré. La saisie et le détail remplacent le journal, en page entière (FR-017, BO-PC-Operation et
 * BO-PC-Validation) ; sur ordinateur, le panneau « À valider » accompagne le journal (FR-018).
 */
@Component({
  selector: 'bo-cash-page',
  imports: [
    RouterLink,
    RouterOutlet,
    UiAmount,
    UiIcon,
    UiStatusPill,
    AccountsDialog,
    BoReceiptViewer,
    CategoriesDialog,
  ],
  templateUrl: './cash-page.html',
})
export class CashPage {
  private readonly service = inject(CashService);
  protected readonly isAdmin = inject(SessionService).isAdmin;

  /** Au-delà de 1024 px : tableau du journal et panneau « À valider » (le balisage diffère). */
  readonly wide = signal(false);
  /** Une saisie ou un détail est ouvert dans le `router-outlet`. */
  readonly child = signal(false);
  private readonly injector = inject(Injector);
  private readonly route = inject(ActivatedRoute);
  /** Opération ouverte à la place du journal, pour y rendre le focus au retour. */
  private openedId: string | null = null;
  /** Élément qui a ouvert l'écran (ligne du journal, lien du panneau), rendu au retour en priorité. */
  private opener: string | null = null;

  readonly overview = signal<AccountList | null>(null);
  readonly journal = signal<TransactionPage | null>(null);
  /** Dépenses en attente, toutes dates, pour le panneau « À valider » (ordinateur, FR-018). */
  readonly pending = signal<TransactionPage | null>(null);
  readonly pendingError = signal(false);
  /** Lignes affichées dans le panneau ; au-delà, lien vers le journal filtré. */
  protected readonly pendingShown = 5;
  readonly categories = signal<Category[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly period = signal<Period>('MONTH');
  readonly accountId = signal<string | null>(null);
  readonly categoryId = signal<string | null>(null);
  readonly type = signal<TransactionType | null>(null);
  readonly status = signal<TransactionStatus | null>(null);
  readonly page = signal(0);

  readonly accountsOpen = signal(false);
  readonly categoriesOpen = signal(false);

  protected readonly typeLabels = TYPE_LABELS;
  protected readonly accountTypeLabel = accountTypeLabel;
  protected readonly statusLabel = statusLabel;
  protected readonly shortDate = shortDate;
  protected readonly types: TransactionType[] = ['INCOME', 'EXPENSE', 'TRANSFER'];
  protected readonly statuses: TransactionStatus[] = [
    'PENDING',
    'VALIDATED',
    'REJECTED',
    'CANCELLED',
  ];

  protected readonly filter = computed<JournalFilter>(() => ({
    ...periodRange(this.period(), new Date()),
    accountId: this.accountId(),
    categoryId: this.categoryId(),
    type: this.type(),
    status: this.status(),
  }));

  protected readonly exportAddress = computed(() => this.service.exportAddress(this.filter()));

  /**
   * Exercice affiché dès le premier rendu (calculé sur la date du jour de l'appareil, bascule au 1er septembre) puis
   * celui de l'API, qui fait foi : l'en-tête n'attend pas le réseau (LCP mobile, T061). Seul un appareil hors du
   * fuseau de Nouakchott (UTC+0) peut différer, la nuit du 31 août, jusqu'à la réponse de l'API.
   */
  protected readonly fiscalYear = computed(() => {
    const o = this.overview();
    if (o) {
      return fiscalYearLabel(o.fiscalYear);
    }
    const [year, month] = today().split('-').map(Number);
    return fiscalYearLabel(month >= 9 ? year : year - 1);
  });

  /** « Octobre 2026 », « Exercice 2026-2027 », ou le nom du compte choisi (BO-Mobile-Caisse). */
  protected readonly periodLabel = computed(() => {
    const today = new Date();
    switch (this.period()) {
      case 'MONTH':
        return this.monthName(today);
      case 'PREVIOUS_MONTH':
        return this.monthName(new Date(today.getFullYear(), today.getMonth() - 1, 1));
      case 'FISCAL_YEAR':
        return `Exercice ${this.fiscalYear()}`;
      default:
        return 'Toutes les dates';
    }
  });

  protected readonly selectedAccountName = computed(
    () => this.overview()?.accounts.find((a) => a.id === this.accountId())?.name ?? null,
  );

  protected readonly activeCount = computed(
    () => this.overview()?.accounts.filter((a) => a.active).length ?? 0,
  );

  protected readonly pages = computed(() => {
    const j = this.journal();
    return j ? Math.max(1, Math.ceil(j.total / j.size)) : 1;
  });

  /** « du mois » pour un mois (« Ce mois-ci », « Mois précédent »), sinon « de la période ». */
  protected readonly periodWord = computed(() =>
    this.period() === 'MONTH' || this.period() === 'PREVIOUS_MONTH' ? 'du mois' : 'de la période',
  );

  /** FR-019 : « Solde du mois » pour un mois, « Solde de la période » pour toute autre période. */
  protected readonly balanceLabel = computed(() => `Solde ${this.periodWord()}`);

  protected readonly countLabel = computed(() => {
    const n = this.journal()?.total ?? 0;
    return n === 1 ? '1 opération' : `${n} opérations`;
  });

  constructor() {
    // Lien « À faire » du tableau de bord (SPEC 011) : `?status=PENDING` ou `REJECTED`, toutes périodes.
    const fromLink = this.route.snapshot.queryParamMap.get('status');
    if (fromLink === 'PENDING' || fromLink === 'REJECTED') {
      this.status.set(fromLink);
      this.period.set('ALL');
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    // Comptes et catégories : au chargement et après chaque changement.
    effect(() => {
      this.service.changes();
      untracked(() => void this.loadOverview());
    });
    // Journal : à chaque filtre, page ou changement.
    effect(() => {
      this.filter();
      this.page();
      this.service.changes();
      untracked(() => void this.loadJournal());
    });
    // Panneau « À valider » : sur ordinateur seulement, au chargement et après chaque changement.
    effect(() => {
      if (!this.wide()) {
        return;
      }
      this.service.changes();
      untracked(() => void this.loadPending());
    });
  }

  private monthName(date: Date): string {
    const name = MONTHS[date.getMonth()];
    return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${date.getFullYear()}`;
  }

  protected async loadOverview(): Promise<void> {
    try {
      const [overview, categories] = await Promise.all([
        this.service.accounts(),
        this.service.categories(),
      ]);
      this.overview.set(overview);
      this.categories.set(categories);
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected async loadJournal(): Promise<void> {
    try {
      this.journal.set(await this.service.journal(this.filter(), this.page()));
      this.error.set(null);
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  protected async loadPending(): Promise<void> {
    try {
      this.pending.set(
        await this.service.journal({ status: 'PENDING', type: 'EXPENSE' }, 0, this.pendingShown),
      );
      this.pendingError.set(false);
    } catch {
      this.pending.set(null);
      this.pendingError.set(true);
    }
  }

  /** Visionneuse ouverte depuis « Pièce » du panneau « À valider » (SPEC 013.2) ; null quand elle est fermée. */
  protected readonly viewer = signal<{
    items: ReceiptViewerItem[];
    operation: ReceiptViewerOperation;
  } | null>(null);
  protected readonly viewerFailed = signal(false);

  /** Charge le détail de la dépense (série de justificatifs et opération liée) puis ouvre la visionneuse. */
  protected async openReceipt(id: string): Promise<void> {
    this.viewerFailed.set(false);
    try {
      const detail = await this.service.read(id);
      const items = viewerItems(this.service, seriesOf(detail));
      if (items.length) {
        this.viewer.set({ items, operation: viewerOperation(detail) });
      }
    } catch {
      this.viewerFailed.set(true);
    }
  }

  /** Carte de compte : filtre le journal sur ce compte ; un second appui retire le filtre. */
  protected toggleAccount(id: string): void {
    this.accountId.update((current) => (current === id ? null : id));
    this.page.set(0);
  }

  protected showPending(): void {
    this.status.set('PENDING');
    this.period.set('ALL');
    this.page.set(0);
    queueMicrotask(() => document.getElementById('journal-heading')?.focus());
  }

  protected resetFilters(): void {
    this.period.set('MONTH');
    this.accountId.set(null);
    this.categoryId.set(null);
    this.type.set(null);
    this.status.set(null);
    this.page.set(0);
  }

  /**
   * La saisie ou le détail remplace le journal (téléphone et ordinateur, FR-017) : le focus passe à son titre, sinon
   * il tomberait sur la page (WCAG 2.4.3).
   */
  protected childOpened(): void {
    this.child.set(true);
    this.openedId = this.route.firstChild?.snapshot.paramMap.get('id') ?? null;
    // Au moment de l'activation, le lien cliqué a encore le focus.
    const active = typeof document !== 'undefined' ? document.activeElement?.id : undefined;
    this.opener = active && /^(row|pending)-/.test(active) ? active : null;
    afterNextRender(
      () => {
        // La page entière change : on repart du haut, sinon le titre focalisé resterait hors de l'écran.
        window.scrollTo?.({ top: 0 });
        (
          document.getElementById('transaction-title') ?? document.getElementById('detail-title')
        )?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  /**
   * Au retour au journal, le focus revient sur l'élément qui a ouvert l'écran (lien du panneau ou ligne), sinon sur la
   * ligne de l'opération, sinon sur le titre du journal.
   */
  protected childClosed(): void {
    this.child.set(false);
    const id = this.openedId;
    const opener = this.opener;
    this.openedId = null;
    this.opener = null;
    afterNextRender(
      () =>
        (
          (opener && document.getElementById(opener)) ||
          (id && document.getElementById(`row-${id}`)) ||
          document.getElementById('journal-heading')
        )?.focus(),
      { injector: this.injector },
    );
  }

  /**
   * Valeur choisie dans une liste de filtres. Listes natives plutôt que `ngModel` : la page n'embarque pas
   * `@angular/forms` (53 ko) dans son premier rendu (T061, LCP mobile).
   */
  private selected(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  protected filterPeriod(event: Event): void {
    this.changed(this.period, this.selected(event) as Period);
  }

  protected filterAccount(event: Event): void {
    this.changed(this.accountId, this.selected(event) || null);
  }

  protected filterCategory(event: Event): void {
    this.changed(this.categoryId, this.selected(event) || null);
  }

  protected filterType(event: Event): void {
    this.changed(this.type, (this.selected(event) || null) as TransactionType | null);
  }

  protected filterStatus(event: Event): void {
    this.changed(this.status, (this.selected(event) || null) as TransactionStatus | null);
  }

  private changed<T>(target: { set(value: T): void }, value: T): void {
    target.set(value);
    this.page.set(0);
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
    const j = this.journal();
    return j ? j.incomeTotal - j.expenseTotal : 0;
  }
}
