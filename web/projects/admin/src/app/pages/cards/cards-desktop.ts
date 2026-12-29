import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import {
  ListAction,
  ListColumn,
  ListExportChoice,
  ListFilter,
  ListPageSize,
  ListTab,
  SortDirection,
  UiAvatar,
  UiCell,
  UiDataList,
  UiDueStatusPill,
} from 'ui';
import { ListState } from '../../shared/list/list-state';
import { downloadUrl } from '../../shared/save-blob';
import { cashError } from '../cash/cash.service';
import { CATEGORY_LABELS, DUE_STATUS_LABELS, DueStatus, MemberCategory } from '../dues/dues.models';
import { CardPanel } from './card-panel';
import { CardStateBadge } from './card-state';
import type { CardRow } from './cards-page';
import type { CardState } from './cards.models';
import { CardsService } from './cards.service';

const COLUMNS: ListColumn[] = [
  { key: 'NAME', label: 'Membre', width: 'auto', sortable: true, title: true },
  { key: 'NUMBER', label: 'N°', width: '6.5rem', sortable: true, priority: 'compact' },
  { key: 'CATEGORY', label: 'Catégorie', width: '18%', sortable: true, priority: 'secondary' },
  { key: 'DUE', label: 'Cotisation', width: '9rem', sortable: true },
  { key: 'CARD', label: 'Carte', width: '8.5rem', sortable: true },
];

const TABS = [
  { key: 'ALL', label: 'Toutes' },
  { key: 'ACTIVE', label: 'Actives' },
  { key: 'TO_GENERATE', label: 'À générer' },
  { key: 'BLOCKED', label: 'Bloquées' },
  { key: 'REVOKED', label: 'Révoquées' },
];

const FILTERED_STATUSES: DueStatus[] = ['UP_TO_DATE', 'PARTIAL', 'LATE', 'EXEMPT'];

/**
 * Cartes de membre sur ordinateur (SPEC 021.3, BO-PC-Cartes) : la liste commune (SPEC 011.2) et, à droite, la carte du
 * membre ouvert.
 */
@Component({
  selector: 'bo-cards-desktop',
  imports: [CardPanel, CardStateBadge, UiAvatar, UiCell, UiDataList, UiDueStatusPill],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <ui-data-list
      class="min-h-0 flex-1"
      label="Cartes de membre"
      [columns]="columns"
      [rows]="list().rows()"
      [rowId]="rowId"
      [rowLabel]="rowLabel"
      [tabs]="tabs()"
      [tab]="list().tab()"
      [query]="list().query()"
      searchPlaceholder="Nom ou numéro"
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
      [detailTitle]="list().openRow()?.name ?? 'Carte de membre'"
      [detailSubtitle]="subtitle()"
      [exportable]="true"
      [exportFormats]="exportFormats"
      (export)="exportList()"
      [status]="list().status()"
      [error]="list().error()"
      emptyText="Aucun membre pour l’instant."
      (tabChange)="list().setTab($event)"
      (queryChange)="list().search($event)"
      (filterChange)="list().setFilter($event.key, $event.value)"
      (clear)="list().clear()"
      (sortChange)="sortBy($event)"
      (pageChange)="list().goTo($event)"
      (pageSizeChange)="resize($event)"
      (fitChange)="list().fitted($event)"
      (selectionChange)="list().select($event)"
      (selectAll)="selectAll()"
      (action)="run($event)"
      (open)="list().open($event)"
      (close)="list().close()"
      (previous)="list().step(-1)"
      (next)="list().step(1)"
      (retry)="retry.emit()"
    >
      <ng-template uiCell="NAME" let-row>
        <span class="inline-flex items-center gap-2.5 align-middle">
          @if (row.hasPhoto) {
            <img [src]="photo(row)" alt="" class="size-8 shrink-0 rounded-full object-cover" />
          } @else {
            <span aria-hidden="true"
              ><ui-avatar [initials]="row.initials" [name]="row.name" tone="soft" [size]="32"
            /></span>
          }
          {{ row.name }}
        </span>
      </ng-template>
      <ng-template uiCell="NUMBER" let-row>
        <span class="tabular-nums">{{ row.memberNumber ?? '—' }}</span>
      </ng-template>
      <ng-template uiCell="CATEGORY" let-row>{{ category(row) }}</ng-template>
      <ng-template uiCell="DUE" let-row>
        @if (row.dueStatus) {
          <ui-due-status [status]="row.dueStatus" />
        }
      </ng-template>
      <ng-template uiCell="CARD" let-row><bo-card-state [state]="row.state" /></ng-template>
      <div uiListDetail class="min-h-0 flex-1 overflow-y-auto p-4">
        @if (list().openId(); as id) {
          <bo-card-panel [memberId]="id" [showTitle]="false" (changed)="changed.emit()" />
        }
      </div>
    </ui-data-list>
  `,
})
export class CardsDesktop {
  private readonly cards = inject(CardsService);

  readonly list = input.required<ListState<CardRow>>();
  /** Membres actifs et l'état de leur carte. */
  readonly members = input.required<CardRow[]>();

  readonly generate = output<CardRow[]>();
  readonly sheet = output<CardRow[]>();
  readonly changed = output<void>();
  readonly retry = output<void>();
  readonly failed = output<string>();

  private readonly table = viewChild.required<UiDataList<CardRow>>(UiDataList);

  protected readonly columns = COLUMNS;
  protected readonly actions: ListAction[] = [
    { key: 'generate', label: 'Générer' },
    { key: 'sheet', label: 'Planche A4' },
  ];
  protected readonly exportFormats: ListExportChoice[] = [{ key: 'xlsx', label: 'Excel (.csv)' }];
  protected readonly subtitle = computed(() => {
    const row = this.list().openRow();
    return row
      ? [row.memberNumber, row.category && CATEGORY_LABELS[row.category]]
          .filter(Boolean)
          .join(' · ')
      : '';
  });
  protected readonly rowId = (r: CardRow) => r.memberId;
  protected readonly rowLabel = (r: CardRow) => r.name;
  protected readonly photo = (r: CardRow) => this.cards.photoUrl(r.memberId);
  protected readonly category = (r: CardRow) => (r.category ? CATEGORY_LABELS[r.category] : '—');

  protected readonly tabs = computed<ListTab[]>(() =>
    TABS.map((tab) => ({ ...tab, count: this.list().tabs()[tab.key] ?? null })),
  );

  protected readonly filters = computed<ListFilter[]>(() => {
    const values = this.list().filters();
    return [
      {
        key: 'category',
        label: 'Catégorie',
        value: values['category'] ?? '',
        options: (Object.keys(CATEGORY_LABELS) as MemberCategory[]).map((value) => ({
          value,
          label: CATEGORY_LABELS[value],
        })),
      },
      {
        key: 'due',
        label: 'Cotisation',
        value: values['due'] ?? '',
        options: FILTERED_STATUSES.map((value) => ({ value, label: DUE_STATUS_LABELS[value] })),
      },
    ];
  });

  constructor() {
    effect(() => {
      this.members();
      untracked(() => void this.list().reload());
    });
  }

  /** L'export suit l'onglet et les filtres de la liste. */
  protected exportList(): void {
    const filters = this.list().filters();
    const tab = this.list().tab();
    downloadUrl(
      this.cards.exportUrl(
        tab === 'ALL' ? null : (tab as CardState),
        (filters['category'] as MemberCategory) || null,
        (filters['due'] as DueStatus) || null,
      ),
    );
  }

  /** Cartes des membres choisis, dans la sélection courante. */
  private chosen(): CardRow[] {
    const ids = new Set(this.list().selection());
    return this.members().filter((r) => ids.has(r.memberId));
  }

  /** Après une action groupée : la barre de sélection disparaît, le focus revient à la liste. */
  done(): void {
    this.list().unselect();
    this.table().focusList();
  }

  protected run(action: string): void {
    (action === 'generate' ? this.generate : this.sheet).emit(this.chosen());
  }

  protected sortBy({ sort, direction }: { sort: string; direction: SortDirection }): void {
    void this.list().sortBy(sort, direction);
  }

  protected resize(size: ListPageSize): void {
    void this.list().resize(size);
  }

  protected selectAll(): void {
    this.list()
      .selectAll()
      .catch((error) => this.failed.emit(cashError(error)));
  }
}
