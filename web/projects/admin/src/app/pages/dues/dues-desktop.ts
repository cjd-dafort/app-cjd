import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import {
  ListAction,
  ListColumn,
  ListFilter,
  ListPageSize,
  ListTab,
  SortDirection,
  UiCell,
  UiDataList,
  UiDueStatusPill,
  UiHead,
  UiMonthCell,
} from 'ui';
import { ListState } from '../../shared/list/list-state';
import { cashError } from '../cash/cash.service';
import {
  CATEGORY_LABELS,
  DueLine,
  DueMonth,
  MONTHS,
  MONTH_NAMES,
  MemberCategory,
  formatMru,
  isBehind,
} from './dues.models';

const COLUMNS: ListColumn[] = [
  { key: 'NAME', label: 'Membre', width: 'auto', sortable: true, title: true },
  { key: 'CATEGORY', label: 'Catégorie', width: '14%', sortable: true, priority: 'secondary' },
  { key: 'MONTHS', label: 'Septembre à août', width: '19.5rem' },
  { key: 'DUE', label: 'Dû (MRU)', width: '7rem', sortable: true, align: 'end' },
  { key: 'STATUS', label: 'Statut', width: '8.5rem', sortable: true },
];

const TABS = [
  { key: 'ALL', label: 'Tous' },
  { key: 'BEHIND', label: 'En retard ou partiel' },
  { key: 'UP_TO_DATE', label: 'À jour' },
  { key: 'EXEMPT', label: 'Exemptés' },
];

/**
 * Cotisations sur ordinateur (SPEC 014.5, BO-PC-Cotisations) : la liste commune (SPEC 011.2) avec la grille des douze
 * mois. Un clic sur un membre ouvre sa fiche (SPEC 014.4).
 */
@Component({
  selector: 'bo-dues-desktop',
  imports: [UiCell, UiDataList, UiDueStatusPill, UiHead, UiMonthCell],
  host: { class: 'flex min-h-0 flex-1 flex-col gap-2' },
  template: `
    @if (notice(); as n) {
      <p
        id="dues-notice"
        class="shrink-0 rounded-field p-3"
        [class]="n.failed ? 'bg-error-bg text-error' : 'bg-success-bg text-success'"
        [attr.role]="n.failed ? 'alert' : 'status'"
      >
        {{ n.text }}
      </p>
    }
    <ui-data-list
      class="min-h-0 flex-1"
      label="Cotisations par membre"
      [columns]="columns"
      [rows]="list().rows()"
      [rowId]="rowId"
      [rowLabel]="rowLabel"
      [tabs]="tabs()"
      [tab]="list().tab()"
      [query]="list().query()"
      searchPlaceholder="Nom du membre"
      [filters]="filters()"
      [total]="list().total()"
      [page]="list().page()"
      [pageSize]="list().pageSize()"
      [sort]="list().sort()"
      [direction]="list().direction()"
      [selected]="list().selected()"
      [selectedCount]="list().selection().length"
      [actions]="actions"
      [status]="list().status()"
      [error]="list().error()"
      emptyText="Aucun membre pour cet exercice."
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
      (open)="open($event)"
      (retry)="list().reload()"
    >
      <p uiListHeader class="ms-auto flex items-center gap-3 text-[13px] text-gray">
        <span>✓ payé</span><span>½ partiel</span><span>! dû</span><span>– exempté</span>
      </p>
      <ng-template uiHead="MONTHS">
        <span class="flex gap-0.5">
          @for (m of months; track $index) {
            <span class="w-[22px] text-center" [title]="m.name"
              ><span aria-hidden="true">{{ m.letter }}</span
              ><span class="sr-only">{{ m.name }} </span></span
            >
          }
        </span>
      </ng-template>
      <ng-template uiCell="NAME" let-row>{{ row.name }}</ng-template>
      <ng-template uiCell="CATEGORY" let-row>{{ category(row) }}</ng-template>
      <ng-template uiCell="MONTHS" let-row>
        <span class="flex gap-0.5">
          @for (cell of row.months; track $index) {
            <ui-month-cell
              size="sm"
              [state]="cell.state"
              [month]="monthLabels[$index]"
              [detail]="rest(cell)"
            />
          }
        </span>
      </ng-template>
      <ng-template uiCell="DUE" let-row>
        <span class="tabular-nums" [class.font-semibold]="row.remainingDue">{{
          row.remainingDue.toLocaleString('fr-FR')
        }}</span>
      </ng-template>
      <ng-template uiCell="STATUS" let-row><ui-due-status [status]="row.status" /></ng-template>
    </ui-data-list>
  `,
})
export class DuesDesktop {
  private readonly router = inject(Router);

  readonly list = input.required<ListState<DueLine>>();
  /** Lignes de l'exercice choisi ; `null` pendant leur lecture. */
  readonly lines = input.required<DueLine[] | null>();
  readonly year = input.required<number>();

  protected readonly columns = COLUMNS;
  protected readonly actions: ListAction[] = [
    { key: 'remind', label: 'Relancer' },
    { key: 'pay', label: 'Encaisser' },
  ];
  protected readonly monthLabels = MONTHS;
  protected readonly months = MONTH_NAMES.map((name) => ({ name, letter: name[0].toUpperCase() }));
  protected readonly rowId = (l: DueLine) => l.memberId;
  protected readonly rowLabel = (l: DueLine) => l.name;
  protected readonly category = (l: DueLine) =>
    l.category ? CATEGORY_LABELS[l.category] : '[À CONFIRMER]';
  protected readonly rest = (cell: DueMonth) =>
    cell.state === 'PARTIAL' ? `reste ${formatMru(cell.remaining)}` : null;

  protected readonly tabs = computed<ListTab[]>(() =>
    TABS.map((tab) => ({ ...tab, count: this.list().tabs()[tab.key] ?? null })),
  );

  protected readonly filters = computed<ListFilter[]>(() => {
    const values = this.list().filters();
    const due = new Set((this.lines() ?? []).flatMap((l) => l.dueMonths));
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
        key: 'month',
        label: 'Mois dû',
        value: values['month'] ?? '',
        options: [...due]
          .sort((a, b) => a - b)
          .map((month) => ({
            value: String(month),
            label: `${MONTH_NAMES[month][0].toUpperCase()}${MONTH_NAMES[month].slice(1)} dû`,
          })),
      },
    ];
  });

  protected readonly notice = signal<{ text: string; failed: boolean } | null>(null);

  constructor() {
    // Autre exercice ou relecture : la page affichée suit.
    effect(() => {
      if (this.lines()) {
        untracked(() => void this.list().reload());
      }
    });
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
      .catch((error) => this.notice.set({ text: cashError(error), failed: true }));
  }

  protected open(id: string): void {
    void this.router.navigate(['/members', id]);
  }

  protected async run(action: string): Promise<void> {
    const chosen = new Set(this.list().selection());
    const behind = (this.lines() ?? [])
      .filter((l) => chosen.has(l.memberId) && isBehind(l.status))
      .map((l) => l.memberId);
    this.notice.set(null);
    if (!behind.length) {
      this.notice.set({ text: 'Aucun membre en retard dans la sélection', failed: false });
      return;
    }
    await this.router.navigate(['/dues', action], {
      queryParams: { members: behind.join(','), year: this.year() },
    });
  }
}
