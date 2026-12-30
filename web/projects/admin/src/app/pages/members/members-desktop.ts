import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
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
} from 'ui';
import { BoListNotice } from '../../shared/list/list-notice';
import { ListState } from '../../shared/list/list-state';
import { CardsService } from '../cards/cards.service';
import { generateMissing } from '../cards/generate-missing';
import { cashError } from '../cash/cash.service';
import {
  CATEGORY_LABELS,
  DUE_STATUS_LABELS,
  DueStatus,
  MemberCategory,
  MemberSummary,
  formatPhone,
  isBehind,
} from '../dues/dues.models';
import { DueStep, NO_PHONE_IN_SELECTION } from '../dues/step-queue';
import { MembersView } from './members-view';

const COLUMNS: ListColumn[] = [
  { key: 'NAME', label: 'Membre', width: 'auto', sortable: true, title: true },
  { key: 'NUMBER', label: 'N°', width: '6.5rem', sortable: true },
  { key: 'CATEGORY', label: 'Catégorie', width: '18%', sortable: true, priority: 'compact' },
  { key: 'PHONE', label: 'Téléphone', width: '9rem', priority: 'secondary' },
  { key: 'DUE', label: 'Cotisation', width: '9rem', sortable: true },
];

const TABS = [
  { key: 'ACTIVE', label: 'Actifs' },
  { key: 'FORMER', label: 'Anciens' },
  { key: 'ALL', label: 'Tous' },
];

const FILTERED_STATUSES: DueStatus[] = ['UP_TO_DATE', 'PARTIAL', 'LATE', 'EXEMPT'];

/**
 * Registre des membres sur ordinateur (SPEC 014.1, BO-PC-Registre) : la liste commune (SPEC 011.2). La fiche reste une
 * route, affichée par l'écran à côté de la liste ; la liste met sa ligne en évidence.
 */
@Component({
  selector: 'bo-members-desktop',
  imports: [BoListNotice, UiCell, UiDataList, UiDueStatusPill],
  host: { class: 'flex min-h-0 flex-1 flex-col gap-2' },
  template: `
    <bo-list-notice id="members-notice" [notice]="notice()" />
    <ui-data-list
      class="min-h-0 flex-1"
      label="Registre des membres"
      [columns]="columns"
      [rows]="list().rows()"
      [rowId]="rowId"
      [rowLabel]="rowLabel"
      [tabs]="tabs()"
      [tab]="list().tab()"
      [query]="list().query()"
      searchPlaceholder="Nom, téléphone ou n° CJD"
      [filters]="filters()"
      [total]="list().total()"
      [page]="list().page()"
      [pageSize]="list().pageSize()"
      [sort]="list().sort()"
      [direction]="list().direction()"
      [selected]="list().selected()"
      [selectedCount]="list().selection().length"
      [actions]="actions"
      [current]="current()"
      [exportable]="exportable()"
      [exportFormats]="exportFormats"
      (export)="export.emit()"
      [status]="list().status()"
      [error]="list().error()"
      emptyText="Aucun membre pour l’instant."
      (tabChange)="notice.set(null); list().setTab($event)"
      (queryChange)="notice.set(null); list().search($event)"
      (filterChange)="notice.set(null); list().setFilter($event.key, $event.value)"
      (clear)="notice.set(null); list().clear()"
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
      <ng-template uiCell="NAME" let-row>{{ row.name }}</ng-template>
      <ng-template uiCell="NUMBER" let-row>
        <span class="tabular-nums">{{ row.memberNumber ?? 'Sans numéro' }}</span>
      </ng-template>
      <ng-template uiCell="CATEGORY" let-row>{{ category(row) }}</ng-template>
      <ng-template uiCell="PHONE" let-row>
        <bdi dir="ltr" class="tabular-nums text-gray">{{ phone(row) }}</bdi>
      </ng-template>
      <ng-template uiCell="DUE" let-row>
        @if (row.status === 'FORMER') {
          <span class="rounded-full bg-line px-2.5 py-0.5 text-[12.5px] font-medium text-ink"
            >Ancien</span
          >
        } @else if (row.dueStatus) {
          <ui-due-status [status]="row.dueStatus" />
        }
      </ng-template>
    </ui-data-list>
  `,
})
export class MembersDesktop {
  private readonly router = inject(Router);
  private readonly cards = inject(CardsService);
  private readonly view = inject(MembersView, { optional: true });

  readonly list = input.required<ListState<MemberSummary>>();
  readonly members = input.required<MemberSummary[]>();
  /** Membre dont la fiche est affichée à côté. */
  readonly current = input<string | null>(null);
  /** L'export du registre est réservé à l'administrateur. */
  readonly exportable = input(false);
  readonly export = output<void>();
  /** Échec de l'export, montré avec les autres messages de la liste. */
  readonly exportError = input<string | null>(null);
  protected readonly exportFormats: ListExportChoice[] = [{ key: 'xlsx', label: 'Excel (.xlsx)' }];

  readonly opened = output<string>();
  readonly retry = output<void>();
  readonly changed = output<void>();

  protected readonly columns = COLUMNS;
  protected readonly actions: ListAction[] = [
    { key: 'pay', label: 'Encaisser' },
    { key: 'remind', label: 'Relancer' },
    { key: 'cards', label: 'Générer les cartes' },
  ];
  protected readonly rowId = (m: MemberSummary) => m.id;
  protected readonly rowLabel = (m: MemberSummary) => m.name;
  protected readonly category = (m: MemberSummary) =>
    m.category ? CATEGORY_LABELS[m.category] : '[À CONFIRMER]';
  protected readonly phone = (m: MemberSummary) => formatPhone(m.phone);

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

  protected readonly notice = signal<{ text: string; failed: boolean } | null>(null);
  private busy = false;
  private readonly table = viewChild.required<UiDataList<MemberSummary>>(UiDataList);

  constructor() {
    effect(() => {
      const text = this.exportError();
      this.notice.set(text ? { text, failed: true } : null);
    });
    // Registre relu (ajout, fiche modifiée) : la page affichée suit.
    effect(() => {
      this.members();
      untracked(() => void this.list().reload());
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
    this.opened.emit(id);
    void this.router.navigate(['/members', id]);
  }

  protected async run(action: string): Promise<void> {
    const chosen = new Set(this.list().selection());
    const members = this.members().filter((m) => chosen.has(m.id));
    this.notice.set(null);
    if (action === 'cards') {
      await this.generate(members);
      return;
    }
    // Seuls ceux qui doivent quelque chose se présentent, un par un (SPEC 014.1).
    const late = members.filter((m) => m.dueStatus && isBehind(m.dueStatus));
    const behind = late.filter((m) => action === 'pay' || m.phone).map((m) => m.id);
    if (!behind.length) {
      const text = late.length ? NO_PHONE_IN_SELECTION : 'Aucun membre en retard dans la sélection';
      this.notice.set({ text, failed: false });
      return;
    }
    if (this.view?.split()) {
      // Grand écran : la fiche s'ouvre sur le premier et les enchaîne (SPEC 014.4, US3).
      this.view.queue.start(action as DueStep, behind);
      this.opened.emit(behind[0]);
      if ((await this.router.navigate(['/members', behind[0]])) === false) {
        this.view.queue.stop();
      } else {
        this.list().unselect();
      }
      return;
    }
    await this.router.navigate(['/dues', action === 'pay' ? 'pay' : 'remind'], {
      queryParams: { members: behind.join(',') },
    });
  }

  private async generate(members: MemberSummary[]): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    try {
      const { done, failed } = await generateMissing(this.cards, members);
      if (failed.length) {
        this.notice.set({ text: `Cartes non générées : ${failed.join(', ')}.`, failed: true });
      } else {
        this.notice.set({
          text: done
            ? `${done} ${done > 1 ? 'cartes générées' : 'carte générée'}, à retrouver dans Cartes de membre`
            : 'Aucune carte à générer dans la sélection',
          failed: false,
        });
      }
      this.list().unselect();
      this.table().focusList();
      this.changed.emit();
    } catch (error) {
      this.notice.set({ text: cashError(error), failed: true });
    } finally {
      this.busy = false;
    }
  }
}
