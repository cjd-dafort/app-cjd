import {
  Component,
  DOCUMENT,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  ListAction,
  ListColumn,
  ListExportFormat,
  ListFilter,
  ListPageSize,
  ListTab,
  SortDirection,
  UiAmount,
  UiCell,
  UiDataList,
  UiIcon,
  UiStatusPill,
  statusLabel,
} from 'ui';
import { SessionService } from '../../auth/session.service';
import { LeaveConfirm } from '../../shared/unsaved-changes';
import { UndoToast } from '../../shared/undo-toast';
import { saveBlob } from '../../shared/save-blob';
import { CashListState, journalFilter, sortOf } from './cash-list-state';
import {
  Account,
  AccountList,
  CashCount,
  BulkPreview,
  BulkSkipped,
  Category,
  DATE_PENDING,
  DATE_PENDING_LABEL,
  TYPE_LABELS,
  TransactionDetail as Detail,
  TransactionSummary,
  TransactionTab,
  accountTypeLabel,
} from './cash.models';
import { CashService, cashError } from './cash.service';
import { fullDate, listDate, shortDate, today } from './dates';
import { TransactionDetail } from './transaction-detail';
import { offerUndo } from './undo-validation';

const COLUMNS: ListColumn[] = [
  { key: 'DATE', label: 'Date', width: '4.75rem', sortable: true },
  { key: 'LABEL', label: 'Libellé', width: 'auto', sortable: true, title: true },
  { key: 'CATEGORY', label: 'Catégorie', width: '15%', sortable: true, priority: 'secondary' },
  { key: 'ACCOUNT', label: 'Compte', width: '14%', sortable: true, priority: 'compact' },
  { key: 'AMOUNT', label: 'Montant (MRU)', width: '8.75rem', sortable: true, align: 'end' },
  { key: 'STATUS', label: 'Statut', width: '10rem', narrowWidth: '9.25rem', sortable: true },
  { key: 'RECEIPT', label: 'Reçu', width: '4rem', priority: 'optional' },
];

const TABS: { key: TransactionTab; label: string }[] = [
  { key: 'ALL', label: 'Toutes' },
  { key: 'PENDING', label: 'À valider' },
  { key: 'INCOME', label: 'Recettes' },
  { key: 'EXPENSE', label: 'Dépenses' },
  { key: 'TRANSFER', label: 'Transferts' },
];

const PERIODS = [
  { value: 'MONTH', label: 'Ce mois-ci' },
  { value: 'PREVIOUS_MONTH', label: 'Mois précédent' },
  { value: 'FISCAL_YEAR', label: 'Exercice en cours' },
];

const NOTICE_DELAY = 10_000;

/** Raisons des dépenses laissées à valider, en une phrase ; vide si tout a été traité. */
export function skippedText(skipped: BulkSkipped): string {
  const reasons = [
    skipped.countGap &&
      `${skipped.countGap} écart${skipped.countGap > 1 ? 's' : ''} de caisse, à décider seul${skipped.countGap > 1 ? 's' : ''}`,
    skipped.own && `${skipped.own} saisie${skipped.own > 1 ? 's' : ''} par vous`,
    skipped.negativeBalance &&
      `${skipped.negativeBalance} qui rendrai${skipped.negativeBalance > 1 ? 'en' : ''}t le solde du compte négatif`,
    skipped.changed && `${skipped.changed} modifiée${skipped.changed > 1 ? 's' : ''} entre-temps`,
  ].filter(Boolean);
  const count = skipped.countGap + skipped.own + skipped.negativeBalance + skipped.changed;
  return count ? `Reste${count > 1 ? 'nt' : ''} à valider : ${reasons.join(', ')}.` : '';
}

/**
 * Caisse sur ordinateur (SPEC 011.2, BO-PC-Caisse) : indicateurs sur une ligne, puis la liste commune des opérations
 * avec sa fiche, la validation groupée et l'export.
 */
@Component({
  selector: 'bo-cash-journal-desktop',
  imports: [TransactionDetail, UiAmount, UiCell, UiDataList, UiIcon, UiStatusPill],
  templateUrl: './cash-journal-desktop.html',
  host: { class: 'relative flex min-h-0 flex-1 flex-col gap-[inherit]' },
})
export class CashJournalDesktop {
  private readonly service = inject(CashService);
  private readonly document = inject(DOCUMENT);
  private readonly isAdmin = inject(SessionService).isAdmin;
  protected readonly list = inject(CashListState);

  readonly overview = input.required<AccountList | null>();
  readonly categories = input.required<Category[]>();
  readonly counts = input<CashCount[] | null>(null);

  protected readonly columns = COLUMNS;
  protected readonly datePendingLabel = DATE_PENDING_LABEL;
  protected readonly typeLabel = (row: TransactionSummary) => TYPE_LABELS[row.type];
  /** Sous le solde d'un compte (BO-PC-Caisse) : dernier comptage, « Mobile money » ou la banque. */
  protected readonly accountNote = (a: Account): string => {
    if (!a.active) {
      return 'Désactivé';
    }
    if (a.type === 'BANKILY' || a.type === 'MASRVI') {
      return 'Mobile money';
    }
    if (a.type === 'BANK') {
      // Le nom de la banque n'est saisi que s'il nomme le compte.
      return a.name === accountTypeLabel(a.type)
        ? '[Banque à confirmer]'
        : accountTypeLabel(a.type);
    }
    const counts = this.counts();
    if (!counts) {
      return '\u00a0';
    }
    const last = counts.find((c) => c.accountId === a.id)?.last;
    return last ? `Compté le ${shortDate(last.at.slice(0, 10))}` : 'Jamais compté';
  };
  protected readonly listDate = listDate;
  protected readonly fullDate = fullDate;
  protected readonly rowId = (row: TransactionSummary) => row.id;
  /** Deux opérations peuvent porter le même libellé : la date les distingue. */
  protected readonly rowLabel = (row: TransactionSummary) => `${row.label}, ${fullDate(row.date)}`;

  protected readonly tabs = computed<ListTab[]>(() =>
    TABS.map((tab) => ({ ...tab, count: this.list.tabs()[tab.key] ?? null })),
  );

  protected readonly filters = computed<ListFilter[]>(() => {
    const values = this.list.filters();
    const filter = (key: string, label: string, options: ListFilter['options']): ListFilter => ({
      key,
      label,
      options,
      value: values[key] ?? '',
    });
    return [
      filter('period', 'Période', PERIODS),
      filter(
        'account',
        'Compte',
        (this.overview()?.accounts ?? []).map((a) => ({ value: a.id, label: a.name })),
      ),
      filter(
        'category',
        'Catégorie',
        this.categories().map((c) => ({
          value: c.id,
          label: `${c.nameFr} (${c.direction === 'INCOME' ? 'recette' : 'dépense'})`,
        })),
      ),
      filter('status', 'Statut', [
        { value: 'PENDING', label: statusLabel('PENDING') },
        { value: 'RECORDED', label: 'Enregistrée' },
        { value: 'APPROVED', label: statusLabel('VALIDATED') },
        { value: 'REJECTED', label: statusLabel('REJECTED') },
        { value: 'CANCELLED', label: statusLabel('CANCELLED') },
        { value: DATE_PENDING, label: DATE_PENDING_LABEL },
      ]),
    ];
  });

  /** « Valider » est réservé aux administrateurs ; l'API le vérifie aussi. */
  protected readonly actions = computed<ListAction[]>(() => [
    ...(this.isAdmin() ? [{ key: 'validate', label: 'Valider' }] : []),
    { key: 'receipts', label: 'Justificatifs PDF' },
  ]);

  /** Un compte désactivé et soldé n'apprend plus rien : il reste dans « Gérer les comptes ». */
  protected readonly shownAccounts = computed(
    () => this.overview()?.accounts.filter((a) => a.active || a.balance !== 0) ?? [],
  );

  protected readonly activeCount = computed(
    () => this.overview()?.accounts.filter((a) => a.active).length ?? 0,
  );

  /** « Solde du mois » : mois choisi, ou mois en cours sans période (BO-PC-Caisse) ; sinon celui de la période. */
  protected readonly balance = computed(() => {
    const period = this.list.filters()['period'];
    const result = this.list.result();
    return {
      label: period === 'FISCAL_YEAR' ? 'Solde de la période' : 'Solde du mois',
      totals: result && {
        income: period ? result.incomeTotal : result.monthIncome,
        expense: period ? result.expenseTotal : result.monthExpense,
      },
    };
  });

  // ------------------------------------------------------------------ fiche

  private readonly detail = signal<Detail | null>(null);
  protected readonly refresh = signal(0);
  private readonly openDetail = computed(() => {
    const detail = this.detail();
    return detail?.id === this.list.openId() ? detail : null;
  });
  protected readonly detailTitle = computed(
    () => this.list.openRow()?.label ?? this.openDetail()?.label ?? 'Opération',
  );
  protected readonly detailSubtitle = computed(() =>
    [
      this.openDetail()?.number && `Opération ${this.openDetail()!.number}`,
      this.list.openRow()?.payee ?? this.openDetail()?.payee,
    ]
      .filter(Boolean)
      .join(' · '),
  );

  protected loaded(detail: Detail): void {
    this.detail.set(detail);
  }

  // ------------------------------------------------------------------ message

  protected readonly notice = signal<{ text: string; failed: boolean } | null>(null);
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;

  /** Un échec reste affiché jusqu'à sa fermeture. */
  protected say(text: string, failed = false): void {
    clearTimeout(this.noticeTimer);
    this.notice.set({ text, failed });
    this.leaveNotice();
  }

  /** Le message ne disparaît pas sous la souris ni sous le focus. */
  protected holdNotice(): void {
    clearTimeout(this.noticeTimer);
  }

  protected leaveNotice(): void {
    clearTimeout(this.noticeTimer);
    if (this.notice()?.failed === false) {
      this.noticeTimer = setTimeout(() => this.notice.set(null), NOTICE_DELAY);
    }
  }

  protected closeNotice(): void {
    this.holdNotice();
    this.notice.set(null);
    this.table().focusList();
  }

  constructor() {
    inject(LeaveConfirm).watch(() => this.hasUnsavedChanges());
    this.list.detailHolds = () => this.detailPanel()?.hasUnsavedChanges() ?? false;
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.noticeTimer);
      this.list.detailHolds = () => false;
    });
    // Première requête à la mesure de la liste ; ensuite, à chaque changement et au retour d'une page entière.
    effect(() => {
      this.service.changes();
      untracked(() => void this.list.reload());
    });
  }

  // ------------------------------------------------------------------ validation groupée

  private readonly toast = inject(UndoToast);
  private readonly detailPanel = viewChild(TransactionDetail);
  private readonly table = viewChild.required<UiDataList<TransactionSummary>>(UiDataList);
  protected readonly busy = signal(false);

  /** Une saisie commencée dans la fiche est protégée avant de changer ce que la liste montre. */
  protected leave(go: () => void, stayed?: () => void): void {
    const detail = this.detailPanel();
    if (detail) {
      detail.requestLeave(go, stayed);
    } else {
      go();
    }
  }

  /** Recherche, filtre ou taille de page retenus : les champs reprennent les valeurs appliquées. */
  private readonly restore = () => this.table().syncControls();

  hasUnsavedChanges(): boolean {
    return this.detailPanel()?.hasUnsavedChanges() ?? false;
  }

  protected onTab(tab: string): void {
    this.leave(() => void this.list.setTab(tab));
  }

  protected onSearch(text: string): void {
    this.leave(() => this.list.search(text), this.restore);
  }

  protected onFilter({ key, value }: { key: string; value: string }): void {
    this.leave(() => void this.list.setFilter(key, value), this.restore);
  }

  protected onClear(): void {
    this.leave(() => void this.list.clear());
  }

  protected onSort({ sort, direction }: { sort: string; direction: SortDirection }): void {
    this.leave(() => void this.list.sortBy(sort, direction));
  }

  protected onPage(page: number): void {
    this.leave(() => void this.list.goTo(page));
  }

  protected onSize(size: ListPageSize): void {
    this.leave(() => void this.list.resize(size), this.restore);
  }

  protected onOpen(id: string): void {
    if (id !== this.list.openId()) {
      this.leave(() => this.list.open(id));
    }
  }

  protected onClose(): void {
    // Échap avec l'avertissement ouvert le ferme, lui seul (US4).
    const detail = this.detailPanel();
    if (detail?.warned()) {
      detail.stay();
      return;
    }
    this.leave(() => this.list.close());
  }

  protected onStep(way: -1 | 1): void {
    this.leave(() => void this.list.step(way));
  }

  protected async selectAll(): Promise<void> {
    try {
      await this.list.selectAll();
    } catch (error) {
      this.say(cashError(error), true);
    }
  }

  /** La validation est réversible : elle part aussitôt, avec « Annuler » (SPEC 011.3, US3). */
  protected async run(action: string): Promise<void> {
    if (action === 'receipts') {
      await this.bundleReceipts();
      return;
    }
    if (action !== 'validate' || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.notice.set(null);
    try {
      const plan = await this.service.previewValidation(
        journalFilter(this.list.current()),
        this.list.selection(),
      );
      if (!plan.items.length) {
        this.say(`Aucune dépense à valider dans la sélection. ${skippedText(plan.skipped)}`.trim());
        return;
      }
      const { validated, skipped, items } = await this.service.validateAll(plan.items);
      // Les lignes écartées dès l'aperçu ne sont pas renvoyées : on les rappelle dans le message.
      const rest = skippedText({
        notPending: plan.skipped.notPending,
        countGap: plan.skipped.countGap + skipped.countGap,
        own: plan.skipped.own + skipped.own,
        negativeBalance: plan.skipped.negativeBalance + skipped.negativeBalance,
        changed: plan.skipped.changed + skipped.changed,
      });
      const done =
        validated > 1
          ? `${validated} dépenses validées.`
          : validated === 1
            ? '1 dépense validée.'
            : 'Aucune dépense validée.';
      const message = `${done} ${rest}`.trim();
      if (items.length) {
        offerUndo(this.toast, this.service, message, items);
      } else {
        this.say(message);
      }
      this.list.unselect();
      this.refresh.update((n) => n + 1);
      // « Valider » a disparu avec la sélection.
      this.table().focusList();
      this.service.changed();
    } catch (error) {
      this.say(cashError(error), true);
      this.service.changed();
    } finally {
      this.busy.set(false);
    }
  }

  private async bundleReceipts(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.notice.set(null);
    try {
      const file = await this.service.receiptsPdf(
        journalFilter(this.list.current()),
        this.list.selection(),
      );
      saveBlob(file, `justificatifs-${today()}.pdf`, this.document);
      this.say('Justificatifs réunis en un PDF.');
    } catch (error) {
      this.say(cashError(error), true);
    } finally {
      this.busy.set(false);
    }
  }

  // ------------------------------------------------------------------ export

  protected readonly exporting = signal(false);

  protected async export(format: ListExportFormat): Promise<void> {
    if (this.exporting()) {
      return;
    }
    this.exporting.set(true);
    this.notice.set(null);
    try {
      const query = this.list.current();
      const selection = this.list.selection();
      const file = await this.service.exportList(
        format,
        journalFilter(query),
        sortOf(query),
        selection.length ? selection : null,
      );
      saveBlob(file, `caisse-${today()}.${format}`, this.document);
      this.say(`Export ${format === 'pdf' ? 'PDF' : 'Excel'} téléchargé.`);
    } catch (error) {
      this.say(cashError(error), true);
    } finally {
      this.exporting.set(false);
    }
  }
}
