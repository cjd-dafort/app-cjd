import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { ListColumn, ListExportFormat, ListTab, UiCell, UiDataList, UiIcon } from 'ui';
import { messageError } from '../../../auth/errors';
import { SessionService } from '../../../auth/session.service';
import { ListQuery, ListState, NEW_ROW } from '../../../shared/list/list-state';
import { saveBlob } from '../../../shared/save-blob';
import { UndoToast } from '../../../shared/undo-toast';
import { LeaveConfirm, warnBeforeUnload } from '../../../shared/unsaved-changes';
import { AUDIENCE_LABELS, Audience, BoardMember, Partner, memberInitials } from '../board.models';
import { BoardService } from '../board.service';
import { AudiencePanel } from './audience-panel';
import { MemberPanel } from './member-panel';
import { PartnerPanel } from './partner-panel';
import { Done } from './sheet';

export type Rubric = 'board' | 'partners' | 'audiences';

const MEMBER_COLUMNS: ListColumn[] = [
  { key: 'position', label: 'Ordre', width: '5.75rem', sortable: true },
  { key: 'name', label: 'Membre', width: 'auto', sortable: true, title: true },
  { key: 'role', label: 'Fonction', width: '34%', sortable: true },
  { key: 'roleAr', label: 'Fonction en arabe', width: '22%', priority: 'secondary' },
  { key: 'status', label: 'Statut', width: '7rem', priority: 'compact', sortable: true },
];
const PARTNER_COLUMNS: ListColumn[] = [
  { key: 'position', label: 'Ordre', width: '5.75rem', sortable: true },
  { key: 'logo', label: 'Logo', width: '5rem', priority: 'compact' },
  { key: 'name', label: 'Partenaire', width: 'auto', sortable: true, title: true },
  { key: 'link', label: 'Site web', width: '30%' },
  { key: 'visible', label: 'Sur le site', width: '8rem' },
];
const AUDIENCE_COLUMNS: ListColumn[] = [
  { key: 'position', label: 'Ordre', width: '5.75rem', sortable: true },
  { key: 'name', label: 'Public', width: '24%', sortable: true, title: true },
  { key: 'textFr', label: 'Texte en français', width: 'auto' },
  { key: 'textAr', label: 'Texte en arabe', width: '28%', priority: 'secondary' },
];

/** Ligne commune aux trois listes, pour la recherche et le tri. */
interface Row {
  id: string;
  position: number;
  name: string;
  /** Texte cherché. */
  text: string;
  /** Onglet : `FORMER` pour un ancien membre, sinon `ALL`. */
  tab: string;
  sort?: Record<string, string>;
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');

function matching<T extends Row>(rows: readonly T[], query: ListQuery): T[] {
  const wanted = fold(query.q);
  const way = query.direction === 'asc' ? 1 : -1;
  return rows
    .filter((r) => r.tab === query.tab && (!wanted || fold(r.text).includes(wanted)))
    .sort((a, b) =>
      query.sort === 'position'
        ? way * (a.position - b.position)
        : way *
          (a.sort?.[query.sort] ?? a.name).localeCompare(b.sort?.[query.sort] ?? b.name, 'fr'),
    );
}

/** `ids` avec `id` placé avant, ou après, `target`. */
export function placed(
  ids: readonly string[],
  id: string,
  target: string,
  after: boolean,
): string[] {
  const rest = ids.filter((other) => other !== id);
  rest.splice(rest.indexOf(target) + (after ? 1 : 0), 0, id);
  return rest;
}

/**
 * Bureau et partenaires sur ordinateur (SPEC 033, planches `BO-PC-Bureau*`) : trois rubriques, la liste commune et la
 * fiche à droite. Les changements sont publiés immédiatement ; « Annuler » reste proposé 8 secondes.
 */
@Component({
  selector: 'bo-board-desktop',
  imports: [AudiencePanel, MemberPanel, PartnerPanel, UiCell, UiDataList, UiIcon],
  host: { class: 'block' },
  templateUrl: './board-desktop.html',
})
export class BoardDesktop {
  private readonly service = inject(BoardService);
  private readonly leave = inject(LeaveConfirm);
  private readonly toast = inject(UndoToast);
  private readonly document = inject(DOCUMENT);
  private readonly isAdmin = inject(SessionService).isAdmin;

  private readonly memberPanel = viewChild(MemberPanel);
  private readonly partnerPanel = viewChild(PartnerPanel);
  private readonly audiencePanel = viewChild(AudiencePanel);

  private readonly members = signal<BoardMember[]>([]);
  private readonly former = signal<BoardMember[]>([]);
  private readonly partners = signal<Partner[]>([]);
  private readonly audiences = signal<Audience[]>([]);
  protected readonly loaded = signal(false);
  protected readonly exporting = signal(false);
  private loading: Promise<void> | null = null;
  /** La rubrique affichée vient du lien « Partenaires ». */
  private linked = false;

  readonly rubric = signal<Rubric>('board');
  protected readonly rubrics: { key: Rubric; label: string }[] = [
    { key: 'board', label: 'Bureau' },
    { key: 'partners', label: 'Partenaires' },
    { key: 'audiences', label: 'Textes « Devenir partenaire »' },
  ];
  protected readonly initialsOf = memberInitials;

  private readonly memberRows = computed(() =>
    [...this.members(), ...this.former()].map((m, i) => ({
      id: m.id,
      position: i,
      name: m.name,
      text: `${m.name} ${m.role.fr ?? ''} ${m.role.ar ?? ''}`,
      tab: m.status === 'FORMER' ? 'FORMER' : 'ALL',
      sort: { role: m.role.fr ?? '', status: m.status === 'FORMER' ? 'Ancien' : 'Actif' },
      // Les anciens sont numérotés à la suite du bureau actuel (planche `BO-PC-Anciens`).
      rank: i + 1,
      member: m,
    })),
  );
  private readonly partnerRows = computed(() =>
    this.partners().map((p, i) => ({
      id: p.id,
      position: i,
      name: p.name,
      text: p.name,
      tab: 'ALL',
      rank: i + 1,
      partner: p,
    })),
  );
  private readonly audienceRows = computed(() =>
    this.audiences().map((a, i) => ({
      id: a.key,
      position: i,
      name: AUDIENCE_LABELS[a.key],
      text: `${AUDIENCE_LABELS[a.key]} ${a.text.fr ?? ''} ${a.text.ar ?? ''}`,
      tab: 'ALL',
      rank: i + 1,
      audience: a,
    })),
  );

  private state<T extends Row>(rows: () => readonly T[], tabs: string[]): ListState<T> {
    return new ListState<T>(
      {
        id: (row) => row.id,
        load: async (query) => {
          await (this.loading ??= this.refresh());
          const found = matching(rows(), query);
          const inSearch = tabs.map((tab) => [tab, matching(rows(), { ...query, tab }).length]);
          const page = Math.min(query.page, Math.max(0, Math.ceil(found.length / query.size) - 1));
          return {
            items: found.slice(page * query.size, (page + 1) * query.size),
            page,
            total: found.length,
            tabs: Object.fromEntries(inSearch),
          };
        },
        ids: async (query) => matching(rows(), query).map((r) => r.id),
        message: messageError,
        holds: () => this.hasUnsavedChanges(),
      },
      { tab: 'ALL', sort: 'position', direction: 'asc' },
    );
  }

  readonly boardList = this.state(() => this.memberRows(), ['ALL', 'FORMER']);
  readonly partnerList = this.state(() => this.partnerRows(), ['ALL']);
  readonly audienceList = this.state(() => this.audienceRows(), ['ALL']);

  protected readonly boardTabs = computed<ListTab[]>(() => [
    { key: 'ALL', label: 'Bureau actuel', count: this.boardList.tabs()['ALL'] ?? null },
    { key: 'FORMER', label: 'Anciens', count: this.boardList.tabs()['FORMER'] ?? null },
  ]);
  protected readonly partnerTabs = computed<ListTab[]>(() => [
    { key: 'ALL', label: 'Partenaires', count: this.partnerList.tabs()['ALL'] ?? null },
  ]);
  protected readonly audienceTabs = computed<ListTab[]>(() => [
    { key: 'ALL', label: 'Publics visés', count: this.audienceList.tabs()['ALL'] ?? null },
  ]);
  /** La fonction en arabe laisse sa place à la fiche. */
  protected readonly memberColumns = computed(() =>
    this.boardList.openId() === null
      ? MEMBER_COLUMNS
      : MEMBER_COLUMNS.filter((c) => c.key !== 'roleAr'),
  );
  protected readonly partnerColumns = PARTNER_COLUMNS;
  protected readonly audienceColumns = AUDIENCE_COLUMNS;
  protected readonly boardActions = computed(() =>
    this.boardList.tab() === 'ALL' ? [{ key: 'former', label: 'Passer en « Ancien »' }] : [],
  );
  protected readonly partnerActions = [{ key: 'export', label: 'Exporter la sélection' }];

  private readonly movableState = (list: ListState<Row>) =>
    list.sort() === 'position' && list.direction() === 'asc' && !list.query().trim();
  protected readonly boardMovable = computed(
    () => this.boardList.tab() === 'ALL' && this.movableState(this.boardList as ListState<Row>),
  );
  protected readonly partnerMovable = computed(() =>
    this.movableState(this.partnerList as ListState<Row>),
  );
  protected readonly audienceMovable = computed(
    () => this.isAdmin() && this.movableState(this.audienceList as ListState<Row>),
  );

  protected readonly rowId = (row: Row) => row.id;
  protected readonly rowLabel = (row: Row) => row.name;

  // ------------------------------------------------------------------ fiche ouverte

  protected readonly openMember = computed(
    () => this.memberRows().find((r) => r.id === this.boardList.openId())?.member ?? null,
  );
  protected readonly openPartner = computed(
    () => this.partnerRows().find((r) => r.id === this.partnerList.openId())?.partner ?? null,
  );
  protected readonly openAudience = computed(
    () => this.audienceRows().find((r) => r.id === this.audienceList.openId())?.audience ?? null,
  );
  protected readonly audienceName = computed(() => {
    const a = this.openAudience();
    return a ? AUDIENCE_LABELS[a.key] : '';
  });
  protected readonly audienceSubtitle = computed(
    () => `Position ${this.audiencePosition() + 1} sur le site`,
  );
  /** Une fiche ouverte porte l'action principale : « Ajouter » s'efface (planches `BO-PC-Bureau*`). */
  protected readonly detailOpen = computed(() => this.list().openId() !== null);
  protected readonly activeMembers = this.members.asReadonly();
  protected readonly partnerCount = computed(() => this.partners().length);
  protected readonly partnerPosition = computed(() =>
    this.partners().findIndex((p) => p.id === this.partnerList.openId()),
  );
  protected readonly audiencePosition = computed(() =>
    this.audiences().findIndex((a) => a.key === this.audienceList.openId()),
  );
  /** Recrée la fiche quand la ligne change de version : elle reprend les valeurs enregistrées. */
  protected readonly memberKey = computed(
    () => `${this.boardList.openId()}:${this.openMember()?.version ?? ''}`,
  );
  protected readonly partnerKey = computed(
    () => `${this.partnerList.openId()}:${this.openPartner()?.version ?? ''}`,
  );
  protected readonly audienceKey = computed(
    () => `${this.audienceList.openId()}:${this.openAudience()?.version ?? ''}`,
  );
  protected readonly memberSubtitle = computed(() => {
    const m = this.openMember();
    if (!m) {
      return this.memberPanel()?.joiningFormer()
        ? 'Absent du site'
        : `Position ${this.members().length + 1} sur le site`;
    }
    if (m.status === 'FORMER') {
      return ['Absent du site', m.termYears].filter(Boolean).join(' · ');
    }
    return `Position ${this.members().indexOf(m) + 1} sur le site`;
  });
  protected readonly partnerSubtitle = computed(() => {
    const p = this.openPartner();
    if (!p) {
      return `Position ${this.partners().length + 1} sur le site`;
    }
    return p.visible ? `Position ${this.partnerPosition() + 1} sur le site` : 'Masqué du site';
  });

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = toSignal(this.route.queryParamMap);

  constructor() {
    warnBeforeUnload(() => this.hasUnsavedChanges());
    // Le menu mène à « Bureau » ou à « Partenaires » (`#partners`), aussi quand l'écran est déjà affiché.
    this.route.fragment.pipe(takeUntilDestroyed()).subscribe((fragment) => {
      if (fragment === 'partners') {
        this.chooseRubric('partners');
      } else if (this.rubric() === 'partners' && this.linked) {
        this.chooseRubric('board');
      }
      this.linked = fragment === 'partners';
    });
    // Une adresse du téléphone (`/board/members/:id`…) mène ici, avec la fiche ou l'onglet demandé.
    effect(() => {
      const params = this.params();
      untracked(() => {
        const member = params?.get('member');
        const partner = params?.get('partner');
        if (partner) {
          this.rubric.set('partners');
          this.partnerList.open(partner);
          this.syncAddress();
        } else if (member) {
          void this.openLinkedMember(member);
        }
        if (params?.get('tab') === 'former') {
          void this.boardList.setTab('FORMER');
        }
      });
    });
  }

  hasUnsavedChanges(): boolean {
    return !!(
      this.memberPanel()?.dirty() ||
      this.partnerPanel()?.dirty() ||
      this.audiencePanel()?.dirty()
    );
  }

  /** La fiche demandée peut être celle d'un ancien : son onglet d'abord, sinon la liste la refermerait. */
  private async openLinkedMember(id: string): Promise<void> {
    if (id !== NEW_ROW) {
      await (this.loading ??= this.refresh()).catch(() => undefined);
      if (this.former().some((m) => m.id === id)) {
        await this.boardList.setTab('FORMER');
      }
    }
    this.boardList.open(id);
  }

  private async refresh(): Promise<void> {
    const [members, former, partners, audiences] = await Promise.all([
      this.service.members('ACTIVE'),
      this.service.members('FORMER'),
      this.service.partners(),
      this.service.audiences(),
    ]);
    this.members.set(members);
    this.former.set(former);
    this.partners.set(partners);
    this.audiences.set(audiences);
    this.loaded.set(true);
  }

  private async reloadAll(): Promise<void> {
    try {
      await (this.loading = this.refresh());
    } catch (e) {
      this.loading = null;
      this.toast.fail(messageError(e));
    }
    await Promise.all(this.lists().map((list) => list.reload()));
  }

  private lists(): ListState<Row>[] {
    return [this.boardList, this.partnerList, this.audienceList] as unknown as ListState<Row>[];
  }

  private list(): ListState<Row> {
    return this.lists()[this.rubrics.findIndex((r) => r.key === this.rubric())];
  }

  // ------------------------------------------------------------------ navigation

  /** Ce qui remplace la fiche abandonne la saisie : la question d'abord (SPEC 011.3). */
  protected async leaving(next: () => void): Promise<void> {
    if (this.hasUnsavedChanges() && !(await this.leave.ask())) {
      return;
    }
    next();
  }

  protected chooseRubric(rubric: Rubric): void {
    if (rubric !== this.rubric()) {
      void this.leaving(() => {
        this.list().close();
        this.rubric.set(rubric);
      }).then(() => this.syncAddress());
    }
  }

  /**
   * L'adresse suit la rubrique affichée, aussi quand on reste pour garder sa saisie : le menu ne marque que
   * « Bureau » ou « Partenaires ».
   */
  private syncAddress(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      fragment: this.rubric() === 'partners' ? 'partners' : undefined,
      queryParamsHandling: 'preserve',
      replaceUrl: true,
    });
  }

  protected rubricKeys(event: KeyboardEvent): void {
    const way = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!way) {
      return;
    }
    event.preventDefault();
    const index = this.rubrics.findIndex((r) => r.key === this.rubric());
    const next = this.rubrics[(index + way + 3) % 3].key;
    this.document.getElementById(`rubric-${next}`)?.focus();
    this.chooseRubric(next);
  }

  protected add(): void {
    void this.leaving(() => {
      const list = this.list();
      if (this.rubric() === 'board' && this.boardList.tab() !== 'ALL') {
        void this.boardList.setTab('ALL');
      }
      list.close();
      // La fiche précédente disparaît avant la nouvelle.
      setTimeout(() => {
        list.open(NEW_ROW);
        setTimeout(() => this.document.getElementById('sheet-name')?.focus());
      });
    });
  }

  protected openRow(id: string): void {
    void this.leaving(() => this.list().open(id));
  }

  protected closeDetail(): void {
    void this.leaving(() => this.list().close());
  }

  protected step(way: -1 | 1): void {
    void this.leaving(() => void this.list().step(way));
  }

  protected setTab(tab: string): void {
    void this.leaving(() => {
      this.boardList.close();
      void this.boardList.setTab(tab);
    });
  }

  protected reload(): void {
    void this.reloadAll();
  }

  // ------------------------------------------------------------------ enregistrements

  protected async saved(done: Done): Promise<void> {
    const list = this.list();
    this.toast.show(done.message, done.undo && (() => void this.undo(done.undo!)));
    if (done.pending) {
      return;
    }
    if (done.open === null) {
      list.close();
    }
    await this.reloadAll();
    if (done.open !== null) {
      list.open(done.open);
      setTimeout(() => this.document.getElementById('list-detail-title')?.focus());
    }
  }

  private async undo(action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
      this.toast.show('Modifications annulées');
    } catch (e) {
      this.toast.fail(messageError(e));
    }
    await this.reloadAll();
  }

  // ------------------------------------------------------------------ ordre et lot

  private currentOrder(rubric: Rubric): string[] {
    if (rubric === 'board') {
      return this.members().map((m) => m.id);
    }
    return rubric === 'partners'
      ? this.partners().map((p) => p.id)
      : this.audiences().map((a) => a.key);
  }

  private saveOrder(rubric: Rubric, ids: string[]): Promise<void> {
    if (rubric === 'board') {
      return this.service.reorderMembers(ids);
    }
    return rubric === 'partners'
      ? this.service.reorderPartners(ids)
      : this.service.reorderAudiences(ids);
  }

  protected move(rubric: Rubric, move: { id: string; target: string; after: boolean }): void {
    void this.leaving(
      () =>
        void this.reorder(
          rubric,
          placed(this.currentOrder(rubric), move.id, move.target, move.after),
        ),
    );
  }

  /** « Monter » et « Descendre » de la fiche. */
  protected shift(rubric: Rubric, way: -1 | 1): void {
    const order = this.currentOrder(rubric);
    const id = this.list().openId()!;
    const target = order[order.indexOf(id) + way];
    if (target) {
      this.move(rubric, { id, target, after: way > 0 });
    }
  }

  private async reorder(rubric: Rubric, ids: string[]): Promise<void> {
    const previous = this.currentOrder(rubric);
    try {
      await this.saveOrder(rubric, ids);
      this.toast.show(
        'Ordre mis à jour sur le site',
        () => void this.undo(() => this.saveOrder(rubric, previous)),
      );
    } catch (e) {
      this.toast.fail(`L’ordre n’a pas pu être enregistré : ${messageError(e)}`);
    }
    await this.reloadAll();
  }

  protected async retire(): Promise<void> {
    const ids = new Set(this.boardList.selection());
    const chosen = this.members().filter((m) => ids.has(m.id));
    if (!chosen.length) {
      return;
    }
    await this.leaving(() => void this.retireNow(chosen));
  }

  private async retireNow(chosen: BoardMember[]): Promise<void> {
    const order = this.currentOrder('board');
    try {
      await this.service.bulkStatus(
        chosen.map((m) => ({ id: m.id, version: m.version })),
        'FORMER',
      );
      this.boardList.unselect();
      this.boardList.close();
      this.toast.show(
        'Passés en « Ancien », retirés du site',
        () =>
          void this.undo(async () => {
            // Une fiche modifiée depuis a une autre version : l'annulation est alors refusée.
            await this.service.bulkStatus(
              chosen.map((m) => ({ id: m.id, version: m.version + 1 })),
              'ACTIVE',
              order,
            );
          }),
      );
    } catch (e) {
      this.toast.fail(messageError(e));
    }
    await this.reloadAll();
  }

  // ------------------------------------------------------------------ export

  protected async export(format: ListExportFormat): Promise<void> {
    if (this.exporting()) {
      return;
    }
    const rubric = this.rubric();
    const list = this.list();
    const rows = [this.memberRows, this.partnerRows, this.audienceRows][
      this.rubrics.findIndex((r) => r.key === rubric)
    ]() as Row[];
    const selection = new Set(list.selection());
    const ids = matching(rows, list.current())
      .map((r) => r.id)
      .filter((id) => !selection.size || selection.has(id));
    const path = rubric === 'board' ? 'board-members' : rubric;
    this.exporting.set(true);
    try {
      const file = await this.service.export(path, format, ids);
      saveBlob(
        file,
        `${{ board: 'bureau', partners: 'partenaires', audiences: 'publics' }[rubric]}.${format}`,
        this.document,
      );
      this.toast.show(`Export ${format === 'pdf' ? 'PDF' : 'Excel'} téléchargé.`);
    } catch {
      this.toast.fail('La liste n’a pas pu être exportée. Réessayez.');
    } finally {
      this.exporting.set(false);
    }
  }
}
