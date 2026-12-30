import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  Injector,
  afterNextRender,
} from '@angular/core';
import {
  ListAction,
  ListColumn,
  ListExportChoice,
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
import { BoListNotice } from '../../shared/list/list-notice';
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
import { DueSheet } from './due-sheet';
import { PayStep } from './pay-step';
import { RemindStep } from './remind-step';
import { DueStep, NO_PHONE_IN_SELECTION, StepQueue } from './step-queue';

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
 * mois. Un clic sur un membre ouvre sa cotisation à droite.
 */
@Component({
  selector: 'bo-dues-desktop',
  imports: [
    BoListNotice,
    DueSheet,
    PayStep,
    RemindStep,
    UiCell,
    UiDataList,
    UiDueStatusPill,
    UiHead,
    UiMonthCell,
  ],
  host: { class: 'flex min-h-0 flex-1 flex-col gap-2' },
  template: `
    <bo-list-notice id="dues-notice" [notice]="notice()" />
    <ui-data-list
      class="min-h-0 flex-1"
      [openId]="list().openId()"
      [hasPrevious]="list().hasPrevious()"
      [hasNext]="list().hasNext()"
      [detailTitle]="opened()?.name ?? 'Cotisation'"
      [detailSubtitle]="subtitle()"
      [exportable]="true"
      [exportFormats]="exportFormats"
      (export)="export.emit()"
      (close)="close()"
      (previous)="move(-1)"
      (next)="move(1)"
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
      (retry)="retry.emit()"
    >
      <p uiListHeader class="ms-auto flex items-center gap-3 text-[13px] text-gray max-xl:hidden">
        @if (!list().openId()) {
          <span>✓ payé</span><span>½ partiel</span><span>! dû</span><span>– exempté</span>
        }
      </p>
      <ng-template uiHead="MONTHS">
        <span class="sr-only">Septembre à août</span>
        <span class="flex gap-0.5" aria-hidden="true">
          @for (m of months; track $index) {
            <span class="w-[22px] text-center" [title]="m.name">{{ m.letter }}</span>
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
        <span class="tabular-nums" [class]="row.remainingDue ? 'font-bold text-error' : ''">{{
          row.remainingDue ? row.remainingDue.toLocaleString('fr-FR') : '—'
        }}</span>
      </ng-template>
      <ng-template uiCell="STATUS" let-row><ui-due-status [status]="row.status" /></ng-template>
      <div uiListDetail class="flex min-h-0 flex-1 flex-col">
        @if (opened(); as line) {
          <!-- Une étape par membre : rien (compte, erreur, réponse en cours) ne passe de l'un à l'autre. -->
          @for (id of [line.memberId]; track id) {
            @if (queue.current() === line.memberId && queue.step() === 'pay') {
              <bo-pay-step
                [line]="line"
                [year]="year()"
                [position]="queue.position()"
                [changed]="reread"
                (paid)="advance()"
                (skip)="advance()"
                (back)="leaveStep()"
              />
            } @else if (queue.current() === line.memberId && queue.step() === 'remind') {
              <bo-remind-step
                [line]="line"
                [year]="year()"
                [position]="queue.position()"
                [changed]="reread"
                (sent)="advance()"
                (skip)="advance()"
                (back)="leaveStep()"
              />
            } @else {
              <bo-due-sheet
                [line]="line"
                (pay)="queue.start('pay', [line.memberId])"
                (remind)="queue.start('remind', [line.memberId])"
              />
            }
          }
        }
      </div>
    </ui-data-list>
  `,
})
export class DuesDesktop {
  protected readonly exportFormats: ListExportChoice[] = [{ key: 'xlsx', label: 'Excel (.csv)' }];
  /** Ligne ouverte, gardée quand la page ou le tri changent. */
  protected readonly opened = computed(
    () => this.lines()?.find((l) => l.memberId === this.list().openId()) ?? null,
  );
  protected readonly subtitle = computed(() => {
    const line = this.opened();
    return line
      ? [line.memberNumber, line.category && CATEGORY_LABELS[line.category]]
          .filter(Boolean)
          .join(' · ')
      : '';
  });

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

  readonly export = output<void>();
  /** Un encaissement ou une relance : les lignes sont relues sans quitter le panneau. */
  readonly changed = output<void>();
  protected readonly queue = new StepQueue();
  private readonly injector = inject(Injector);
  protected readonly reread = () => this.changed.emit();
  readonly retry = output<void>();

  constructor() {
    // Panneau refermé par la liste (filtre, onglet) : l'étape ne doit pas revenir à sa réouverture.
    effect(() => {
      if (!this.list().openId()) {
        untracked(() => this.queue.stop());
      }
    });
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
    this.queue.stop();
    void this.list().open(id);
  }

  protected close(): void {
    this.queue.stop();
    this.list().close();
  }

  protected move(way: -1 | 1): void {
    this.queue.stop();
    void this.list().step(way);
  }

  /** Membre suivant de la sélection ; à la fin, le panneau revient à la cotisation. */
  protected advance(): void {
    const step = this.queue.step();
    const next = this.queue.next();
    if (next) {
      void this.list().open(next);
    } else {
      this.focusSheet(step);
    }
  }

  protected leaveStep(): void {
    const step = this.queue.step();
    this.queue.stop();
    this.focusSheet(step);
  }

  /** L'étape disparaît avec ses boutons : le focus revient sur celui qui l'avait ouverte. */
  private focusSheet(step: DueStep | null): void {
    afterNextRender(
      () =>
        (
          document.getElementById(step === 'remind' ? 'sheet-remind' : 'sheet-pay') ??
          document.getElementById('list-detail-title')
        )?.focus(),
      { injector: this.injector },
    );
  }

  protected run(action: string): void {
    const chosen = new Set(this.list().selection());
    const behind = (this.lines() ?? []).filter((l) => chosen.has(l.memberId) && isBehind(l.status));
    const ids = behind.filter((l) => action === 'pay' || l.phone).map((l) => l.memberId);
    this.notice.set(null);
    if (!behind.length) {
      this.notice.set({ text: 'Aucun membre en retard dans la sélection', failed: false });
      return;
    }
    if (!ids.length) {
      this.notice.set({ text: NO_PHONE_IN_SELECTION, failed: false });
      return;
    }
    this.queue.start(action as DueStep, ids);
    this.list().unselect();
    void this.list().open(ids[0]);
  }
}
