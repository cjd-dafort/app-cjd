import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  ListColumn,
  ListExportFormat,
  ListFilter,
  ListTab,
  UiCell,
  UiDataList,
  actionWhere,
  UiIcon,
} from 'ui';
import { messageError } from '../../../auth/errors';
import { ListQuery, ListState } from '../../../shared/list/list-state';
import { saveBlob } from '../../../shared/save-blob';
import { UndoToast } from '../../../shared/undo-toast';
import { ActionSheet } from '../action-sheet';
import { ActionList, ActionListItem, inSiteOrder } from '../actions.models';
import { ActionsService } from '../actions.service';
import { schoolYearLabel } from '../school-year';

const COLUMNS: ListColumn[] = [
  { key: 'position', label: 'Ordre', width: '5.75rem', sortable: true },
  { key: 'title', label: 'Action', width: 'auto', sortable: true, title: true },
  { key: 'status', label: 'Statut', width: '9rem', sortable: true },
  { key: 'arabic', label: 'Version arabe', width: '9rem', sortable: true, priority: 'compact' },
  { key: 'date', label: 'Date', width: '8rem', sortable: true, priority: 'secondary' },
];

const FILTERS = [
  {
    key: 'status',
    label: 'Statut',
    options: [
      { value: 'PUBLISHED', label: 'Publié' },
      { value: 'DRAFT', label: 'Brouillon' },
    ],
  },
  {
    key: 'arabic',
    label: 'Version arabe',
    options: [
      { value: 'COMPLETE', label: 'Complet' },
      { value: 'TODO', label: 'À compléter' },
    ],
  },
];

const DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');

export interface ActionRow {
  id: string;
  item: ActionListItem;
  /** Place sur le site dans son année. */
  rank: number;
  name: string;
}

/**
 * Liste des actions sur ordinateur (SPEC 032 vue 006.1, planche `BO-PC-Actions`) : un onglet par année puis
 * « Toutes », tableau dans l'ordre du site, fiche à droite. L'action à la une reste en tête de son année.
 */
@Component({
  selector: 'bo-actions-desktop',
  imports: [UiIcon, ActionSheet, RouterLink, UiCell, UiDataList],
  host: { class: 'flex h-dvh min-h-[560px] flex-col gap-3 px-6 pt-[18px] pb-4 text-[14px]' },
  templateUrl: './actions-desktop.html',
})
export class ActionsDesktop {
  private readonly service = inject(ActionsService);
  private readonly toast = inject(UndoToast);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  /** Action désignée par l'adresse (`/actions/:id`). */
  readonly linked = input<string | null>(null);

  private readonly data = signal<ActionList | null>(null);
  private loading: Promise<void> | null = null;
  protected readonly exporting = signal(false);

  readonly list = new ListState<ActionRow>(
    {
      id: (row) => row.id,
      load: async (query) => {
        await (this.loading ??= this.refresh());
        const found = this.matching(query);
        const tabs = [...this.years(), 'ALL'].map(
          (tab) => [tab, this.matching({ ...query, tab }).length] as const,
        );
        const page = Math.min(query.page, Math.max(0, Math.ceil(found.length / query.size) - 1));
        return {
          items: found.slice(page * query.size, (page + 1) * query.size),
          page,
          total: found.length,
          tabs: Object.fromEntries(tabs),
        };
      },
      ids: async (query) => this.matching(query).map((r) => r.id),
      message: messageError,
    },
    { tab: '', sort: 'position', direction: 'asc' },
  );

  /** Années qui ont des actions, la plus récente d'abord. */
  private readonly years = computed(() =>
    [...new Set((this.data()?.actions ?? []).map((a) => a.schoolYear))]
      .sort((a, b) => b - a)
      .map(String),
  );

  /** L'onglet choisi ; au départ, l'année en cours si elle a des actions, sinon la plus récente. */
  protected readonly tab = computed(() => {
    const chosen = this.list.tab();
    if (chosen === 'ALL' || this.years().includes(chosen)) {
      return chosen;
    }
    const current = String(this.data()?.currentSchoolYear ?? '');
    return this.years().includes(current) ? current : (this.years()[0] ?? 'ALL');
  });

  protected readonly tabs = computed<ListTab[]>(() => [
    ...this.years().map((y) => ({
      key: y,
      label: schoolYearLabel(Number(y)),
      count: this.list.tabs()[y] ?? null,
    })),
    { key: 'ALL', label: 'Toutes', count: this.list.tabs()['ALL'] ?? null },
  ]);

  protected readonly filters = computed<ListFilter[]>(() =>
    FILTERS.map((f) => ({ ...f, value: this.list.filters()[f.key] ?? '' })),
  );

  protected readonly columns = computed(() =>
    this.list.openId() === null ? COLUMNS : COLUMNS.filter((c) => c.key !== 'date'),
  );

  /** L'ordre du site ne change que dans une année, liste entière et dans son ordre enregistré. */
  protected readonly movable = computed(
    () =>
      this.tab() !== 'ALL' &&
      this.list.sort() === 'position' &&
      this.list.direction() === 'asc' &&
      !this.list.query().trim() &&
      Object.values(this.list.filters()).every((v) => !v),
  );
  protected readonly canMove = (row: ActionRow) => !row.item.featured;

  protected readonly actions = [{ key: 'draft', label: 'Repasser en brouillon' }];
  protected readonly rowId = (row: ActionRow) => row.id;
  protected readonly rowLabel = (row: ActionRow) => row.name;

  private readonly open = computed(() =>
    (this.data()?.actions ?? []).find((a) => a.id === this.list.openId()),
  );
  protected readonly detailTitle = computed(() => this.open()?.title ?? 'Sans titre');
  protected readonly detailSubtitle = computed(() => {
    const action = this.open();
    return action ? actionWhere(action.place, action.date, 'fr') : '';
  });

  constructor() {
    // Une action modifiée, publiée, déplacée ou supprimée : la liste se relit.
    let seen = this.service.changes();
    effect(() => {
      const changes = this.service.changes();
      untracked(() => {
        if (changes !== seen) {
          void this.reload();
        }
        seen = changes;
      });
    });
    effect(() => {
      const id = this.linked();
      if (id) {
        untracked(() => void this.openLinked(id));
      }
    });
  }

  private async openLinked(id: string): Promise<void> {
    await (this.loading ??= this.refresh()).catch(() => undefined);
    const action = this.data()?.actions.find((a) => a.id === id);
    if (action && this.tab() !== 'ALL' && this.tab() !== String(action.schoolYear)) {
      await this.list.setTab(String(action.schoolYear));
    }
    this.list.open(id);
  }

  private async refresh(): Promise<void> {
    this.data.set(await this.service.list());
  }

  protected async reload(): Promise<void> {
    try {
      await (this.loading = this.refresh());
    } catch (e) {
      this.loading = null;
      this.toast.fail(messageError(e));
    }
    // L'action ouverte a été supprimée : le panneau se ferme.
    const open = this.list.openId();
    if (open && !this.data()?.actions.some((a) => a.id === open)) {
      this.list.close();
    }
    await this.list.reload();
  }

  private matching(query: ListQuery): ActionRow[] {
    const actions = this.data()?.actions ?? [];
    const tab = query.tab || this.tab();
    const rows: ActionRow[] = this.years().flatMap((year) =>
      inSiteOrder(actions, Number(year)).map((item, i) => ({
        id: item.id,
        item,
        rank: i + 1,
        name: item.title ?? 'Sans titre',
      })),
    );
    const wanted = fold(query.q);
    const { status, arabic } = query.filters;
    const found = rows.filter(
      ({ item }) =>
        (tab === 'ALL' || String(item.schoolYear) === tab) &&
        (!wanted || fold(`${item.title ?? ''} ${item.place ?? ''}`).includes(wanted)) &&
        (!status || (status === 'DRAFT') === (item.status === 'DRAFT')) &&
        (!arabic || (arabic === 'TODO') === item.arIncomplete),
    );
    const key: Record<string, (row: ActionRow) => string> = {
      title: (r) => r.name,
      status: (r) => r.item.status,
      arabic: (r) => String(r.item.arIncomplete),
      date: (r) => r.item.date ?? '',
    };
    const sortKey = key[query.sort];
    if (sortKey) {
      found.sort((a, b) => sortKey(a).localeCompare(sortKey(b), 'fr'));
    }
    return query.direction === 'asc' ? found : found.reverse();
  }

  protected date(row: ActionRow): string {
    return row.item.date ? DATE.format(new Date(row.item.date)) : '—';
  }

  protected openRow(id: string): void {
    this.list.open(id);
  }

  protected closeDetail(): void {
    this.list.close();
    if (this.linked()) {
      void this.router.navigate(['/actions']);
    }
  }

  /** La ligne `id` va avant ou après `target`, dans la même année. */
  protected async move(move: { id: string; target: string; after: boolean }): Promise<void> {
    const year = Number(this.tab());
    const previous = inSiteOrder(this.data()?.actions ?? [], year).map((a) => a.id);
    const ids = previous.filter((id) => id !== move.id);
    ids.splice(ids.indexOf(move.target) + (move.after ? 1 : 0), 0, move.id);
    try {
      await this.service.reorder(year, ids);
      this.toast.show(
        'Ordre mis à jour sur le site',
        () => void this.undoing(() => this.service.reorder(year, previous)),
      );
    } catch (e) {
      this.toast.fail(`L’ordre n’a pas pu être enregistré : ${messageError(e)}`);
    }
    this.service.notifyChange();
  }

  private async undoing(undo: () => Promise<unknown>): Promise<void> {
    try {
      await undo();
      this.toast.show('Modifications annulées');
    } catch (e) {
      this.toast.fail(messageError(e));
    }
    this.service.notifyChange();
  }

  /** « Repasser en brouillon » sur la sélection ; annulable si aucune n'avait de modifications en attente. */
  protected async draftSelection(): Promise<void> {
    const chosen = new Set(this.list.selection());
    const online = (this.data()?.actions ?? []).filter(
      (a) => chosen.has(a.id) && a.status !== 'DRAFT',
    );
    const done: { id: string; version: number }[] = [];
    try {
      for (const item of online) {
        const action = await this.service.read(item.id);
        const unpublished = await this.service.unpublish(item.id, action.version);
        done.push({ id: item.id, version: unpublished.version });
      }
      const undo = online.every((a) => a.status === 'PUBLISHED')
        ? () =>
            void this.undoing(async () => {
              for (const d of done) {
                await this.service.publish(d.id, d.version);
              }
            })
        : undefined;
      this.toast.show(
        done.length > 1
          ? `${done.length} actions repassées en brouillon`
          : 'Action repassée en brouillon',
        done.length ? undo : undefined,
      );
    } catch (e) {
      this.toast.fail(messageError(e));
    }
    this.list.unselect();
    this.service.notifyChange();
  }

  protected async export(format: ListExportFormat): Promise<void> {
    if (this.exporting()) {
      return;
    }
    this.exporting.set(true);
    try {
      const selection = this.list.selection();
      const ids = selection.length
        ? selection
        : this.matching(this.list.current()).map((r) => r.id);
      const file = await this.service.export(format, ids);
      saveBlob(file, `actions.${format}`, this.document);
      this.toast.show(`Export ${format === 'pdf' ? 'PDF' : 'Excel'} téléchargé.`);
    } catch {
      this.toast.fail('La liste n’a pas pu être exportée. Réessayez.');
    } finally {
      this.exporting.set(false);
    }
  }
}
