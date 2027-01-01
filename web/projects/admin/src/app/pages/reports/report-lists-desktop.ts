import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ListColumn,
  ListExportFormat,
  ListFilter,
  ListTab,
  UiBadge,
  UiCell,
  UiDataList,
  UiIcon,
  formatMru,
} from 'ui';
import { BoListNotice, ListMessage } from '../../shared/list/list-notice';
import { ListState } from '../../shared/list/list-state';
import { saveBlob } from '../../shared/save-blob';
import { UndoToast } from '../../shared/undo-toast';
import { cashError } from '../cash/cash.service';
import { today } from '../cash/dates';
import {
  AccountRow,
  CATEGORY_TYPE,
  CategoryRow,
  GRANT_DISPLAY_STATUS,
  GrantDisplayStatus,
  GrantRow,
  ReportListView,
  ReportRow,
  accountList,
  accountRows,
  categoryList,
  categoryRows,
  grantList,
  grantRows,
  shareLabel,
  signedMru,
} from './report-lists';
import { AnnualReport, firstDay, shortDate } from './reports.models';
import { ReportsService } from './reports.service';

// Planche BO-PC-Rapports-Categories : toutes les colonnes restent, le texte est abrégé. Les pourcentages sont les siens ;
// sous 900 px de liste (fiche ouverte), des largeurs fixes gardent les montants et les en-têtes entiers, et le texte
// prend la place restante.
const CATEGORY_COLUMNS: ListColumn[] = [
  {
    key: 'NAME',
    label: 'Catégorie',
    width: '30%',
    narrowWidth: 'auto',
    sortable: true,
    title: true,
  },
  { key: 'TYPE', label: 'Type', width: '14%', narrowWidth: '6rem', sortable: true },
  {
    key: 'AMOUNT',
    label: 'Montant (MRU)',
    width: '18%',
    narrowWidth: '9rem',
    sortable: true,
    align: 'end',
  },
  { key: 'PERCENT', label: 'Part du total', width: '34%', narrowWidth: '28%', sortable: true },
];

const GRANT_COLUMNS: ListColumn[] = [
  {
    key: 'NAME',
    label: 'Financeur',
    width: '14%',
    narrowWidth: 'auto',
    sortable: true,
    title: true,
  },
  { key: 'PROJECT', label: 'Projet', width: '26%', narrowWidth: '4.25rem', sortable: true },
  {
    key: 'RECEIVED',
    label: 'Reçu (MRU)',
    width: '15%',
    narrowWidth: '6.5rem',
    sortable: true,
    align: 'end',
  },
  {
    key: 'SPENT',
    label: 'Dépensé (MRU)',
    width: '15%',
    narrowWidth: '6.5rem',
    sortable: true,
    align: 'end',
  },
  { key: 'REMAINING', label: 'Reste (MRU)', width: '13%', narrowWidth: '6.75rem', align: 'end' },
  { key: 'STATUS', label: 'Statut', width: '13%', narrowWidth: '6.25rem' },
];

const TABS: Record<ReportListView, { key: string; label: string }[]> = {
  categories: [
    { key: 'ALL', label: 'Toutes' },
    { key: 'INCOME', label: 'Recettes' },
    { key: 'EXPENSE', label: 'Dépenses' },
  ],
  grants: [{ key: 'ALL', label: 'Subventions' }],
  accounts: [{ key: 'ALL', label: 'Comptes' }],
};

const TEXTS: Record<ReportListView, { label: string; search: string; empty: string }> = {
  categories: {
    label: 'Recettes et dépenses par catégorie',
    search: 'Catégorie',
    empty: 'Aucune recette ni dépense sur cet exercice.',
  },
  grants: {
    label: 'Subventions',
    search: 'Financeur ou projet',
    empty: 'Aucune subvention en cours.',
  },
  accounts: { label: 'Soldes par compte', search: 'Compte', empty: 'Aucun compte.' },
};

interface Detail {
  title: string;
  subtitle: string;
  amount: string;
  lines: { label: string; value: string }[];
  warnings: { id: string; text: string; tone: string }[];
  grantId: string | null;
}

/**
 * Onglets « Catégories », « Subventions » et « Soldes par compte » sur ordinateur (SPEC 015.3) : la liste commune
 * (SPEC 011.2), sa fiche à droite et l'export Excel ou PDF des lignes affichées.
 */
@Component({
  selector: 'bo-report-lists',
  imports: [BoListNotice, RouterLink, UiBadge, UiCell, UiDataList, UiIcon],
  host: { class: 'flex min-h-0 flex-col gap-2' },
  template: `
    <bo-list-notice id="reports-list-notice" [notice]="notice()" />
    <!-- Une liste neuve par onglet : elle mesure sa place et charge ses lignes. -->
    @for (v of [view()]; track v) {
      <!-- Colonne étroite : l'en-tête passe sur deux lignes plutôt que d'être coupé. -->
      <ui-data-list
        class="min-h-0 flex-1 [&_thead_th]:whitespace-normal [&_thead_button]:[text-align:inherit] [&_thead_button]:leading-tight"
        [label]="texts().label"
        [searchPlaceholder]="texts().search"
        [emptyText]="texts().empty"
        [columns]="columns()"
        [rows]="list().rows()"
        [rowId]="rowId"
        [rowLabel]="rowLabel"
        [tabs]="tabs()"
        [tab]="list().tab()"
        [query]="list().query()"
        [filters]="filters()"
        [total]="list().total()"
        [page]="list().page()"
        [pageSize]="list().pageSize()"
        [sort]="list().sort()"
        [direction]="list().direction()"
        [selected]="list().selected()"
        [selectedCount]="list().selection().length"
        [actions]="actions"
        [openId]="list().openId()"
        [hasPrevious]="list().hasPrevious()"
        [hasNext]="list().hasNext()"
        [detailTitle]="detail()?.title ?? ''"
        [detailSubtitle]="detail()?.subtitle ?? ''"
        [status]="list().status()"
        [error]="list().error()"
        [exportable]="true"
        [panelBeside]="true"
        [exporting]="exporting()"
        (tabChange)="list().setTab($event)"
        (queryChange)="list().search($event)"
        (filterChange)="list().setFilter($event.key, $event.value)"
        (clear)="list().clear()"
        (sortChange)="list().sortBy($event.sort, $event.direction)"
        (pageChange)="list().goTo($event)"
        (pageSizeChange)="list().resize($event)"
        (fitChange)="list().fitted($event)"
        (selectionChange)="list().select($event)"
        (selectAll)="list().selectAll()"
        (action)="export('xlsx')"
        (export)="export($event)"
        (open)="list().open($event)"
        (close)="list().close()"
        (previous)="list().step(-1)"
        (next)="list().step(1)"
        (retry)="list().reload()"
      >
        @switch (v) {
          @case ('categories') {
            <a
              uiListHeader
              id="reports-export-annual"
              [href]="annualUrl()"
              download
              class="ms-auto inline-flex h-9 items-center text-[13px] font-medium whitespace-nowrap text-blue underline underline-offset-2"
              >Bilan de l’exercice (Excel)</a
            >
          }
          @case ('grants') {
            <a
              uiListHeader
              id="reports-grant-new"
              routerLink="/reports/grants/new"
              class="ms-auto inline-flex h-9 items-center rounded-[10px] border border-button-line bg-white px-3.5 font-medium text-navy hover:bg-sand"
              >Ajouter</a
            >
          }
          @case ('accounts') {
            <!-- Masquée aux largeurs où la planche la masque. -->
            <p
              uiListHeader
              class="ms-auto text-[13px] text-gray max-[1391px]:hidden @max-[861px]/list:hidden"
            >
              Transferts entre comptes compris
            </p>
          }
        }

        <ng-template uiCell="NAME" let-row>
          @if (row.active === false) {
            <!-- Le nom s'abrège, jamais la mention ; liste très étroite : elle passe dessous. -->
            <span
              class="flex min-w-0 items-baseline gap-1 @max-[641px]/list:flex-col @max-[641px]/list:items-start @max-[641px]/list:gap-0 @max-[641px]/list:leading-tight"
            >
              <span class="max-w-full min-w-0 truncate">{{ row.name }}</span>
              <span class="shrink-0 font-normal text-gray">(désactivé)</span>
            </span>
          } @else {
            {{ row.name }}
          }
        </ng-template>
        <ng-template uiCell="TYPE" let-row>{{ typeLabel(row) }}</ng-template>
        <ng-template uiCell="AMOUNT" let-row>
          <bdi dir="ltr" class="font-semibold tabular-nums">{{ money(row.amount) }}</bdi>
        </ng-template>
        <ng-template uiCell="PERCENT" let-row>
          <span class="flex items-center gap-3">
            <span aria-hidden="true" class="flex-1 rounded bg-sand">
              <span
                data-bar
                class="block h-2 rounded"
                [class]="row.type === 'INCOME' ? 'bg-blue' : 'bg-expense'"
                [style.inline-size.%]="row.percent"
              ></span>
            </span>
            <bdi dir="ltr" class="w-12 shrink-0 tabular-nums">{{ share(row) }}</bdi>
          </span>
        </ng-template>
        <ng-template uiCell="PROJECT" let-row
          ><span dir="auto">{{ row.project }}</span></ng-template
        >
        <ng-template uiCell="RECEIVED" let-row>
          <bdi dir="ltr" class="tabular-nums">{{ money(row.received) }}</bdi>
        </ng-template>
        <ng-template uiCell="SPENT" let-row>
          <bdi dir="ltr" class="tabular-nums">{{ money(row.spent) }}</bdi>
        </ng-template>
        <ng-template uiCell="REMAINING" let-row>
          <bdi dir="ltr" class="font-semibold tabular-nums">{{ money(row.remaining) }}</bdi>
        </ng-template>
        <ng-template uiCell="STATUS" let-row>
          <ui-badge [tone]="statuses[statusOf(row)].tone">{{
            statuses[statusOf(row)].label
          }}</ui-badge>
        </ng-template>
        <ng-template uiCell="OPENING" let-row>
          <bdi dir="ltr" class="tabular-nums">{{ money(row.opening) }}</bdi>
        </ng-template>
        <ng-template uiCell="INFLOW" let-row>
          <bdi dir="ltr" class="tabular-nums">{{ money(row.inflow) }}</bdi>
        </ng-template>
        <ng-template uiCell="OUTFLOW" let-row>
          <bdi dir="ltr" class="tabular-nums">{{ money(row.outflow) }}</bdi>
        </ng-template>
        <ng-template uiCell="CLOSING" let-row>
          <bdi dir="ltr" class="font-semibold tabular-nums">{{ money(row.closing) }}</bdi>
        </ng-template>

        @if (detail(); as d) {
          <div uiListDetail class="flex min-h-0 flex-1 flex-col">
            <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-auto px-[18px] py-3.5">
              <p class="text-[26px] font-semibold tabular-nums">
                <bdi dir="ltr">{{ d.amount }}</bdi>
              </p>
              <dl>
                @for (line of d.lines; track line.label) {
                  <div class="flex justify-between gap-3 border-b border-line-soft py-2">
                    <dt class="text-gray">{{ line.label }}</dt>
                    <dd class="text-end font-medium">{{ line.value }}</dd>
                  </div>
                }
              </dl>
              @for (w of d.warnings; track w.id) {
                <p
                  [id]="w.id"
                  class="flex items-start gap-2.5 rounded-[14px] px-3.5 py-3 leading-snug"
                  [class]="w.tone"
                >
                  <ui-icon name="warning" [size]="20" />
                  <span>{{ w.text }}</span>
                </p>
              }
            </div>
            @if (d.grantId; as id) {
              <div class="grid shrink-0 grid-cols-2 gap-2 border-t border-line-soft px-[18px] py-3">
                <a
                  id="reports-grant-open"
                  [routerLink]="['/reports/grants', id]"
                  class="flex min-h-11 items-center justify-center rounded-[10px] border border-button-line bg-white font-medium text-navy"
                  >Ouvrir le détail</a
                >
                <button
                  type="button"
                  id="reports-grant-pdf"
                  class="min-h-11 rounded-[10px] border border-button-line bg-white font-medium text-navy aria-disabled:opacity-45"
                  [attr.aria-disabled]="exporting() || null"
                  (click)="grantReport(id)"
                >
                  Rapport (PDF)
                </button>
              </div>
            }
          </div>
        }
      </ui-data-list>
    }
  `,
})
export class ReportListsDesktop {
  private readonly service = inject(ReportsService);
  private readonly toast = inject(UndoToast);
  private readonly document = inject(DOCUMENT);

  readonly view = input.required<ReportListView>();
  readonly report = input.required<AnnualReport>();

  protected readonly notice = signal<ListMessage | null>(null);
  protected readonly exporting = signal(false);
  private readonly grants = signal<GrantRow[]>([]);
  private grantsRequest: Promise<GrantRow[]> | null = null;

  private readonly categories = computed(() => categoryRows(this.report()));
  private readonly accounts = computed(() => accountRows(this.report()));

  private readonly categoryState = categoryList(() => this.categories());
  private readonly grantState: ListState<GrantRow> = grantList(
    () => this.loadGrants(),
    () => this.grantState.filters()['status'] === 'CLOSED',
  );
  private readonly accountState = accountList(() => this.accounts());

  protected readonly list = computed(
    () =>
      ({
        categories: this.categoryState,
        grants: this.grantState,
        accounts: this.accountState,
      })[this.view()] as unknown as ListState<ReportRow>,
  );

  protected readonly texts = computed(() => TEXTS[this.view()]);
  protected readonly statuses = GRANT_DISPLAY_STATUS;
  protected readonly actions = [{ key: 'export', label: 'Exporter la sélection' }];
  protected readonly money = signedMru;
  protected readonly share = shareLabel;
  protected readonly typeLabel = (row: CategoryRow) => CATEGORY_TYPE[row.type];
  protected readonly statusOf = (row: GrantRow) => row.status;
  protected readonly rowId = (row: ReportRow) => row.id;
  protected readonly rowLabel = (row: ReportRow) => row.name;

  private readonly openingLabel = computed(() => `Au ${shortDate(firstDay(this.report().year))}`);
  private readonly closingLabel = computed(() => `Au ${shortDate(this.report().availableOn)}`);

  private readonly accountColumns = computed<ListColumn[]>(() => {
    const amount = (key: string, label: string, narrowWidth: string): ListColumn => ({
      key,
      label,
      width: '18%',
      narrowWidth,
      sortable: true,
      align: 'end',
    });
    return [
      {
        key: 'NAME',
        label: 'Compte',
        width: '24%',
        narrowWidth: 'auto',
        sortable: true,
        title: true,
      },
      amount('OPENING', this.openingLabel(), '7rem'),
      amount('INFLOW', 'Entrées', '6.5rem'),
      amount('OUTFLOW', 'Sorties', '6.5rem'),
      amount('CLOSING', this.closingLabel(), '7.5rem'),
    ];
  });

  protected readonly columns = computed(() => {
    switch (this.view()) {
      case 'categories':
        return CATEGORY_COLUMNS;
      case 'grants':
        return GRANT_COLUMNS;
      default:
        return this.accountColumns();
    }
  });

  protected readonly tabs = computed<ListTab[]>(() => {
    const counts = this.list().result()?.tabs;
    return TABS[this.view()].map((t) => ({ ...t, count: counts?.[t.key] ?? null }));
  });

  /** « En cours » et « Soldée » ; « Accordée » et « Clôturée » seulement s'il en existe. */
  protected readonly filters = computed<ListFilter[]>(() => {
    if (this.view() !== 'grants') {
      return [];
    }
    const present = new Set(this.grants().map((g) => g.status));
    const options = (['ONGOING', 'SETTLED', 'GRANTED', 'CLOSED'] as GrantDisplayStatus[])
      .filter((s) => s === 'ONGOING' || s === 'SETTLED' || present.has(s))
      .map((s) => ({ value: s, label: GRANT_DISPLAY_STATUS[s].label }));
    return [
      {
        key: 'status',
        label: 'Statut',
        value: this.grantState.filters()['status'] ?? '',
        options,
      },
    ];
  });

  protected readonly detail = computed<Detail | null>(() => {
    const id = this.list().openId();
    if (id === null) {
      return null;
    }
    const report = this.report();
    switch (this.view()) {
      case 'categories': {
        const row = this.categories().find((r) => r.id === id);
        return row ? this.categoryDetail(row, report.label) : null;
      }
      case 'grants': {
        const row = this.grants().find((r) => r.id === id);
        return row ? this.grantDetail(row) : null;
      }
      default: {
        const row = this.accounts().find((r) => r.id === id);
        return row ? this.accountDetail(row, report.label) : null;
      }
    }
  });

  constructor() {
    // Autre exercice : les lignes sont relues et la sélection de l'ancien est abandonnée.
    effect(() => {
      this.report();
      untracked(() => {
        for (const state of [this.categoryState, this.accountState]) {
          state.unselect();
          void state.reload();
        }
      });
    });
    effect(() => {
      this.view();
      untracked(() => this.notice.set(null));
    });
  }

  protected annualUrl(): string {
    return this.service.annualExportUrl(this.report().year);
  }

  /** La sélection, sinon le résultat filtré, dans l'ordre de l'écran (SPEC 011.2, US4). */
  protected async export(format: ListExportFormat): Promise<void> {
    if (this.exporting()) {
      return;
    }
    const view = this.view();
    await this.download(async () => {
      const ids = await this.list().exportIds();
      const year = this.report().year;
      const file = await this.service.reportListExport(view, format, year, ids);
      const name = { categories: 'categories', grants: 'subventions', accounts: 'soldes' }[view];
      // Mêmes noms que l'API : une subvention n'appartient pas à un exercice.
      const period = view === 'grants' ? today() : `${year}-${year + 1}`;
      saveBlob(file, `${name}-${period}.${format}`, this.document);
    });
  }

  protected async grantReport(id: string): Promise<void> {
    if (this.exporting()) {
      return;
    }
    await this.download(async () => {
      const file = await this.service.grantReportFile(id, 'pdf');
      saveBlob(file, `rapport-subvention-${today()}.pdf`, this.document);
      this.toast.show('Rapport prêt');
    });
  }

  private async download(work: () => Promise<void>): Promise<void> {
    this.exporting.set(true);
    this.notice.set(null);
    try {
      await work();
    } catch (error) {
      this.notice.set({ text: cashError(error), failed: true });
    } finally {
      this.exporting.set(false);
    }
  }

  private loadGrants(): Promise<GrantRow[]> {
    this.grantsRequest ??= this.service.grants('ALL').then(
      (grants) => {
        const rows = grantRows(grants);
        this.grants.set(rows);
        return rows;
      },
      (error: unknown) => {
        // « Réessayer » relit.
        this.grantsRequest = null;
        throw error;
      },
    );
    return this.grantsRequest;
  }

  private categoryDetail(row: CategoryRow, year: string): Detail {
    return {
      title: row.name,
      subtitle: CATEGORY_TYPE[row.type],
      amount: `${signedMru(row.amount)} MRU`,
      lines: [
        { label: 'Part du total', value: shareLabel(row) },
        { label: 'Exercice', value: year },
      ],
      warnings: [],
      grantId: null,
    };
  }

  private grantDetail(row: GrantRow): Detail {
    const lines = [
      { label: 'Reçu', value: `${signedMru(row.received)} MRU` },
      { label: 'Dépensé', value: `${signedMru(row.spent)} MRU (${row.spentShare} %)` },
      { label: 'Reste', value: `${signedMru(row.remaining)} MRU` },
      { label: 'Statut', value: GRANT_DISPLAY_STATUS[row.status].label },
    ];
    // Mêmes messages que la fiche de la subvention (grant-page.html).
    const warnings: Detail['warnings'] = [];
    if (row.receivedOverrun > 0) {
      warnings.push({
        id: 'reports-grant-received-overrun',
        text: `Les dépenses dépassent le montant reçu de ${formatMru(row.receivedOverrun)} MRU : le club avance cette somme.`,
        tone: 'bg-warning-bg text-warning',
      });
    }
    if (row.overrun > 0) {
      warnings.push({
        id: 'reports-grant-overrun',
        text: `Les dépenses dépassent le montant accordé de ${formatMru(row.overrun)} MRU : cette part ne sera pas remboursée par le bailleur.`,
        tone: 'bg-error-bg text-error',
      });
    }
    return {
      title: row.name,
      subtitle: row.project,
      amount: `${signedMru(row.received)} MRU`,
      lines,
      warnings,
      grantId: row.id,
    };
  }

  private accountDetail(row: AccountRow, year: string): Detail {
    return {
      title: row.name,
      subtitle: `Compte · exercice ${year}`,
      amount: `${signedMru(row.closing)} MRU`,
      lines: [
        { label: this.openingLabel(), value: signedMru(row.opening) },
        { label: 'Entrées', value: signedMru(row.inflow) },
        { label: 'Sorties', value: signedMru(row.outflow) },
        { label: this.closingLabel(), value: signedMru(row.closing) },
      ],
      warnings: [],
      grantId: null,
    };
  }
}
