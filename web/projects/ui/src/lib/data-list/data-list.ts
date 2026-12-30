import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  OutputEmitterRef,
  TemplateRef,
  afterNextRender,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { UiIcon } from '../icon/icon';
import {
  UiDataListExport,
  selectionLabel,
  EXPORT_CHOICES,
  ListExportChoice,
} from './data-list-export';
import { UiDataListPager, rangeLabel } from './data-list-pager';
import {
  ListAction,
  ListColumn,
  ListExportFormat,
  ListFilter,
  ListPageSize,
  ListStatus,
  ListTab,
  SortDirection,
} from './data-list.models';
import { DEFAULT_ROWS, watchFit } from './fit-rows';

/** En-tête d'une colonne non triable à la place de son libellé (mois d'une grille, BO-PC-Cotisations). */
@Directive({ selector: 'ng-template[uiHead]' })
export class UiHead {
  readonly uiHead = input.required<string>();
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

/** Contenu d'une cellule : `<ng-template uiCell="amount" let-row>…</ng-template>`. */
@Directive({ selector: 'ng-template[uiCell]' })
export class UiCell {
  readonly uiCell = input.required<string>();
  readonly template = inject<TemplateRef<{ $implicit: unknown }>>(TemplateRef);
}

const HIDDEN = {
  primary: '',
  compact: ' @max-[641px]/list:hidden',
  secondary: ' max-[1081px]:hidden @max-[861px]/list:hidden',
  optional: ' max-[1391px]:hidden @max-[861px]/list:hidden',
};

/**
 * Liste du backoffice sur ordinateur (SPEC 011.2, BO-PC-Caisse) : onglets avec leur nombre, export, recherche, filtres,
 * tableau trié, pagination, sélection et fiche à droite. Présentation seule : l'écran fournit les lignes et répond aux
 * événements. Le parent est une colonne flex à hauteur définie ; la page ne défile pas, seuls le tableau (nombre fixe
 * de lignes) et la fiche le peuvent.
 *
 * Contenu projeté : un `ng-template uiCell` par colonne et `[uiListDetail]` pour le corps de la fiche ;
 * `[uiListHeader]` pour une mention à côté de « Exporter ».
 */
@Component({
  selector: 'ui-data-list',
  imports: [
    CdkDrag,
    CdkDragHandle,
    CdkDropList,
    NgTemplateOutlet,
    UiDataListExport,
    UiDataListPager,
    UiIcon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative flex min-h-0 min-w-0 flex-1 gap-3 text-[14px] text-ink',
    '(keydown.escape)': 'escape($event)',
  },
  template: `
    <section
      #card
      tabindex="-1"
      [attr.aria-label]="label()"
      class="@container/list flex max-h-full min-w-0 flex-1 flex-col overflow-hidden rounded-[14px] border border-line bg-white"
      [class.self-start]="short()"
    >
      <!-- Onglets et export -->
      <div
        class="flex shrink-0 items-center justify-between gap-2 border-b border-line-soft px-3.5"
      >
        <div
          role="tablist"
          aria-label="Vue"
          class="flex min-w-0 overflow-x-auto overflow-y-hidden"
          (keydown)="arrows($event)"
        >
          @for (t of tabs(); track t.key) {
            <button
              type="button"
              role="tab"
              [id]="'list-tab-' + t.key"
              [attr.aria-selected]="t.key === tab()"
              aria-controls="list-panel"
              [attr.tabindex]="t.key === tab() ? 0 : -1"
              class="h-[46px] border-b-[3px] px-3 whitespace-nowrap @max-[641px]/list:px-1.5 @max-[641px]/list:text-[13px] focus-visible:-outline-offset-3"
              [class]="
                t.key === tab()
                  ? 'border-gold font-semibold text-navy'
                  : 'border-transparent text-gray'
              "
              (click)="chooseTab(t.key)"
            >
              {{ t.label }}
              @if (t.count !== null) {
                <span class="tabular-nums">{{ format(t.count) }}</span>
              }
            </button>
          }
        </div>
        <ng-content select="[uiListHeader]" />
        @if (exportable()) {
          <ui-data-list-export
            [total]="total()"
            [selectedCount]="selectedCount()"
            [busy]="exporting()"
            [formats]="exportFormats()"
            (export)="export.emit($event)"
          />
        }
      </div>

      <!-- Recherche et filtres, remplacés par la barre de sélection -->
      <div class="flex h-[54px] shrink-0 items-center gap-2 px-3.5">
        @if (selectedCount() > 0) {
          <div
            role="group"
            aria-label="Sélection"
            data-list-selection
            class="-mx-1.5 flex h-[42px] min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-navy ps-3.5 pe-1.5 text-white"
          >
            <span class="font-semibold whitespace-nowrap">{{ selectionText() }}</span>
            @if (pageSelected() && selectedCount() < total()) {
              <button
                type="button"
                class="h-8 whitespace-nowrap text-gold underline"
                (click)="chooseAll()"
              >
                Sélectionner les {{ format(total()) }}
              </button>
            }
            <span class="grow"></span>
            @for (a of actions(); track a.key) {
              <button
                type="button"
                class="h-8 rounded-[10px] border border-button-line bg-white px-3.5 font-medium whitespace-nowrap text-navy hover:bg-sand"
                (click)="action.emit(a.key)"
              >
                {{ a.label }}
              </button>
            }
            <button
              type="button"
              aria-label="Annuler la sélection"
              data-list-unselect
              class="flex h-8 items-center rounded-[10px] px-2 hover:bg-white/10"
              (click)="unselect()"
            >
              <ui-icon name="close" [size]="18" />
            </button>
          </div>
        } @else {
          <label
            class="flex h-9 max-w-80 min-w-0 flex-[1_1_200px] items-center gap-2 rounded-[9px] border border-field-line bg-white px-2.5 text-gray focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-navy"
          >
            <ui-icon name="search" [size]="16" />
            <input
              type="search"
              aria-label="Rechercher"
              class="w-full min-w-0 flex-1 bg-transparent text-ink outline-none"
              maxlength="100"
              [placeholder]="searchPlaceholder()"
              [value]="query()"
              (input)="queryChange.emit(valueOf($event))"
            />
          </label>
          @for (f of filters(); track f.key) {
            <select
              [id]="'list-filter-' + f.key"
              [attr.aria-label]="f.label"
              class="h-9 max-w-[180px] min-w-[84px] rounded-[9px] border px-2.5 @max-[641px]/list:px-1"
              [class]="
                f.value ? 'border-navy bg-blue-soft font-semibold' : 'border-field-line bg-white'
              "
              (change)="filterChange.emit({ key: f.key, value: valueOf($event) })"
            >
              <option value="" [selected]="!f.value">{{ f.label }}</option>
              @for (o of f.options; track o.value) {
                <option [value]="o.value" [selected]="o.value === f.value">{{ o.label }}</option>
              }
            </select>
          }
          @if (dirty()) {
            <button
              type="button"
              class="h-9 rounded-[10px] px-2 font-medium text-blue hover:bg-sand"
              (click)="reset()"
            >
              <span class="@max-[641px]/list:sr-only">Effacer</span>
              <span class="hidden @max-[641px]/list:block"
                ><ui-icon name="close" [size]="18"
              /></span>
            </button>
          }
        }
      </div>

      <div
        id="list-panel"
        role="tabpanel"
        [attr.aria-labelledby]="'list-tab-' + tab()"
        [attr.tabindex]="rows().length ? null : 0"
        class="relative min-h-0 flex-auto scroll-pt-[38px] overflow-x-hidden overflow-y-auto"
        [attr.aria-busy]="status() === 'loading'"
      >
        @if (status() === 'error') {
          <div role="alert" class="flex flex-col items-center gap-2.5 px-5 py-6.5 text-center">
            <p class="text-[16px] font-semibold">Impossible d’afficher la liste</p>
            <p class="text-[13px] text-gray">{{ error() }}</p>
            <button type="button" [class]="secondary" (click)="retry.emit()">Réessayer</button>
          </div>
        } @else if (rows().length) {
          <table
            [attr.aria-label]="label()"
            class="w-full table-fixed border-separate border-spacing-0"
          >
            <thead>
              <tr>
                @if (selectable()) {
                  <th scope="col" class="w-11" [class]="head">
                    <input
                      #all
                      type="checkbox"
                      aria-label="Tout sélectionner sur cette page"
                      class="mx-auto block size-[18px] cursor-pointer accent-navy"
                      [checked]="pageSelected()"
                      [indeterminate]="pageMixed()"
                      (change)="togglePage()"
                    />
                  </th>
                }
                @for (c of columns(); track c.key) {
                  <th
                    scope="col"
                    [style.--column]="c.width"
                    [style.--narrow]="c.narrowWidth ?? c.width"
                    [attr.aria-sort]="ariaSort(c)"
                    [class]="
                      head +
                      pad +
                      ' w-(--column) @max-[900px]/list:w-(--narrow) @max-[641px]/list:w-[calc(var(--narrow)-0.5rem)] ' +
                      alignOf(c) +
                      hiddenOf(c)
                    "
                  >
                    @if (c.sortable) {
                      <button
                        type="button"
                        class="inline-flex h-9 items-center gap-1 font-medium"
                        [class]="sort() === c.key ? 'font-semibold text-navy' : 'text-gray'"
                        (click)="sortBy(c.key)"
                      >
                        {{ c.label }}
                        <svg
                          aria-hidden="true"
                          width="10"
                          height="14"
                          viewBox="0 0 10 14"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="1.8"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        >
                          <path [attr.d]="arrow(c.key)" />
                        </svg>
                      </button>
                    } @else if (headTemplates()[c.key]; as head) {
                      <ng-container *ngTemplateOutlet="head" />
                    } @else {
                      {{ c.label }}
                    }
                  </th>
                }
              </tr>
            </thead>
            <tbody
              cdkDropList
              [cdkDropListDisabled]="!movable()"
              (cdkDropListDropped)="dropped($event)"
              class="motion-reduce:[&_.cdk-drag-animating]:transition-none"
            >
              @for (row of rows(); track rowId()(row)) {
                @let id = rowId()(row);
                <tr
                  cdkDrag
                  [cdkDragDisabled]="!movable() || !canMove()(row)"
                  class="group/row cursor-pointer"
                  [attr.data-row]="id"
                  [attr.data-on]="
                    id === openId() || id === current() || selected().has(id) ? '' : null
                  "
                  (click)="clickRow($event, id)"
                >
                  @if (selectable()) {
                    <td [class]="cell">
                      <input
                        type="checkbox"
                        [attr.aria-label]="'Sélectionner ' + rowLabel()(row)"
                        class="mx-auto block size-[18px] cursor-pointer accent-navy"
                        [checked]="selected().has(id)"
                        (change)="toggle(id)"
                      />
                    </td>
                  }
                  @for (c of columns(); track c.key) {
                    @if (c.title) {
                      <th
                        scope="row"
                        [class]="cell + pad + ' truncate text-start font-normal' + hiddenOf(c)"
                      >
                        <button
                          type="button"
                          [id]="'row-' + id"
                          class="inline-block max-w-full truncate align-middle font-semibold text-navy hover:underline"
                          dir="auto"
                          [attr.aria-expanded]="current() === null ? id === openId() : null"
                          [attr.aria-current]="id === current() ? 'true' : null"
                          (click)="openRow(id)"
                        >
                          <ng-container
                            *ngTemplateOutlet="templates()[c.key]; context: { $implicit: row }"
                          />
                        </button>
                      </th>
                    } @else {
                      <td [class]="cell + pad + ' truncate ' + alignOf(c) + hiddenOf(c)">
                        @if (movable() && canMove()(row) && c.key === handleColumn()) {
                          <button
                            type="button"
                            cdkDragHandle
                            [id]="'move-' + id"
                            class="me-1 inline-flex h-8 w-7 cursor-grab items-center justify-center rounded-lg align-middle text-gray hover:bg-sand"
                            [attr.aria-label]="
                              'Déplacer ' + rowLabel()(row) + ', flèches haut et bas'
                            "
                            title="Glisser pour déplacer"
                            (keydown)="moveKey($event, id)"
                          >
                            <ui-icon name="grip" [size]="16" />
                          </button>
                        }
                        <ng-container
                          *ngTemplateOutlet="templates()[c.key]; context: { $implicit: row }"
                        />
                      </td>
                    }
                  }
                </tr>
              }
            </tbody>
          </table>
        } @else if (status() === 'loading') {
          <p class="px-5 py-6.5 text-center text-gray">Chargement…</p>
        } @else if (filtered()) {
          <div data-list-none class="flex flex-col items-center gap-2.5 px-5 py-6.5 text-center">
            <svg aria-hidden="true" width="168" height="28" class="text-gold">
              <defs>
                <pattern id="list-weave" width="28" height="28" patternUnits="userSpaceOnUse">
                  <path
                    d="M14 2 L26 14 L14 26 L2 14 Z"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.4"
                  />
                  <path d="M14 10 L18 14 L14 18 L10 14 Z" fill="currentColor" />
                </pattern>
              </defs>
              <rect width="168" height="28" fill="url(#list-weave)" />
            </svg>
            <p class="text-[16px] font-semibold">Aucun résultat pour ces filtres</p>
            <p class="text-[13px] text-gray">
              Modifiez la recherche ou effacez les filtres pour revoir la liste.
            </p>
            <button type="button" [class]="secondary" (click)="reset()">Effacer les filtres</button>
          </div>
        } @else {
          <p data-list-empty class="px-5 py-6.5 text-center text-gray">{{ emptyText() }}</p>
        }
      </div>

      <ui-data-list-pager
        [total]="total()"
        [page]="page()"
        [rows]="pageRows()"
        [pageSize]="pageSize()"
        [fit]="fit()"
        (pageChange)="pageChange.emit($event)"
        (pageSizeChange)="pageSizeChange.emit($event)"
      />
    </section>
    <p role="status" class="sr-only">{{ announcement() }}</p>
    <p role="status" class="sr-only">{{ selectedCount() > 0 ? selectionText() : '' }}</p>
    <p role="status" class="sr-only">{{ moveNotice() }}</p>
    <p role="status" class="sr-only">{{ stepped() && openId() !== null ? detailTitle() : '' }}</p>

    @if (openId() !== null) {
      <aside
        #panel
        aria-labelledby="list-detail-title"
        class="flex w-[348px] shrink-0 flex-col overflow-hidden rounded-[14px] border border-line bg-white max-[1391px]:w-[328px]"
        [class]="
          panelBeside()
            ? 'max-[1001px]:absolute max-[1001px]:inset-y-0 max-[1001px]:end-0 max-[1001px]:z-10 max-[1001px]:w-95 max-[1001px]:rounded-none max-[1001px]:shadow-2xl'
            : 'max-[1180px]:absolute max-[1180px]:inset-y-0 max-[1180px]:end-0 max-[1180px]:z-10 max-[1180px]:w-95 max-[1180px]:rounded-none max-[1180px]:shadow-2xl'
        "
      >
        <header
          class="flex shrink-0 items-start gap-1 border-b border-line-soft ps-[18px] pe-2.5 pt-3.5 pb-3"
        >
          <div class="flex min-w-0 flex-1 flex-col gap-[3px]">
            <h2
              id="list-detail-title"
              tabindex="-1"
              dir="auto"
              class="text-[16px] leading-[1.3] font-semibold break-words"
              style="font-family: inherit"
            >
              {{ detailTitle() }}
            </h2>
            @if (detailSubtitle()) {
              <p class="text-[13px] break-words text-gray">{{ detailSubtitle() }}</p>
            }
          </div>
          <button
            type="button"
            aria-label="Ligne précédente"
            [class]="square"
            [attr.aria-disabled]="!hasPrevious() || null"
            (click)="step(hasPrevious(), previous)"
          >
            <ui-icon name="chevron" [size]="16" class="-rotate-90" />
          </button>
          <button
            type="button"
            aria-label="Ligne suivante"
            [class]="square"
            [attr.aria-disabled]="!hasNext() || null"
            (click)="step(hasNext(), next)"
          >
            <ui-icon name="chevron" [size]="16" class="rotate-90" />
          </button>
          <button
            type="button"
            aria-label="Fermer le détail"
            [class]="square"
            (click)="closeDetail()"
          >
            <ui-icon name="close" [size]="18" />
          </button>
        </header>
        <div class="flex min-h-0 flex-1 flex-col">
          <ng-content select="[uiListDetail]" />
        </div>
      </aside>
    }
  `,
})
export class UiDataList<Row> {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly cells = contentChildren(UiCell);
  private readonly heads = contentChildren(UiHead);
  private readonly card = viewChild.required<ElementRef<HTMLElement>>('card');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  /** Nom de la liste, lu par les lecteurs d'écran (« Opérations de caisse »). */
  readonly label = input.required<string>();
  readonly columns = input.required<ListColumn[]>();
  readonly rows = input.required<readonly Row[]>();
  readonly rowId = input.required<(row: Row) => string>();
  /** Nom d'une ligne, pour sa case à cocher. */
  readonly rowLabel = input.required<(row: Row) => string>();
  readonly tabs = input.required<ListTab[]>();
  readonly tab = input.required<string>();
  readonly query = input('');
  readonly searchPlaceholder = input('');
  readonly filters = input<ListFilter[]>([]);
  readonly total = input.required<number>();
  readonly page = input.required<number>();
  readonly pageSize = input<ListPageSize>('auto');
  readonly sort = input.required<string>();
  readonly direction = input.required<SortDirection>();
  readonly selected = input<ReadonlySet<string>>(new Set());
  /** Faux : liste en lecture seule, sans cases à cocher. */
  readonly selectable = input(true);
  /** Lignes choisies qui font partie du résultat, toutes pages comprises. */
  readonly selectedCount = input(0);
  readonly actions = input<ListAction[]>([]);
  readonly openId = input<string | null>(null);
  /**
   * Fiche à côté du tableau jusqu'à 1000 px, comme les planches (BO-PC-Rapports-Categories), au lieu des 1180 px de la
   * SPEC 011.2 : réservé aux écrans dont le tableau reste lisible à côté d'elle.
   */
  readonly panelBeside = input(false);
  /** Ligne dont la fiche est affichée hors de la liste (écran à routes) : mise en évidence sans ouvrir de panneau. */
  readonly current = input<string | null>(null);
  readonly hasPrevious = input(false);
  readonly hasNext = input(false);
  readonly detailTitle = input('');
  readonly detailSubtitle = input('');
  readonly status = input<ListStatus>('ready');
  /** Message d'un échec de chargement. */
  readonly error = input<string | null>(null);
  /** Formats proposés par le menu « Exporter ». */
  readonly exportFormats = input<ListExportChoice[]>(EXPORT_CHOICES);
  readonly emptyText = input('Aucune ligne pour l’instant.');
  /** Vrai si l'utilisateur a le droit d'exporter ; sinon le menu est absent. */
  readonly exportable = input(false);
  readonly exporting = input(false);

  readonly tabChange = output<string>();
  readonly queryChange = output<string>();
  readonly filterChange = output<{ key: string; value: string }>();
  /** Recherche, filtres et onglet remis à leur départ. */
  readonly clear = output<void>();
  readonly sortChange = output<{ sort: string; direction: SortDirection }>();
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<ListPageSize>();
  /** Lignes qui tiennent à l'écran : première mesure, puis à chaque changement de hauteur. */
  readonly fitChange = output<number>();
  readonly selectionChange = output<ReadonlySet<string>>();
  readonly selectAll = output<void>();
  readonly action = output<string>();
  readonly open = output<string>();
  readonly close = output<void>();
  readonly previous = output<void>();
  readonly next = output<void>();
  readonly retry = output<void>();
  readonly export = output<ListExportFormat>();

  /** Lignes déplaçables à la poignée et aux flèches : seulement quand la liste est dans son ordre enregistré. */
  readonly movable = input(false);
  /** Lignes qui gardent leur place (action à la une) : ni poignée ni flèches. */
  readonly canMove = input<(row: Row) => boolean>(() => true);
  /** Colonne qui porte la poignée. */
  readonly handleColumn = input('');
  /** La ligne `id` va avant, ou après, la ligne `target` ; l'écran enregistre et réordonne les lignes. */
  readonly moved = output<{ id: string; target: string; after: boolean }>();
  protected readonly moveNotice = signal('');

  protected readonly head =
    'sticky top-0 z-[1] h-[38px] border-y border-line bg-table-head text-[13px] font-medium whitespace-nowrap text-gray';
  protected readonly pad = ' px-2.5 @max-[641px]/list:px-1.5';
  protected readonly cell =
    'h-11 border-b border-line-soft group-hover/row:bg-row-hover group-data-on/row:bg-blue-soft';
  protected readonly secondary =
    'h-10 rounded-[10px] border border-button-line bg-white px-3.5 font-medium text-navy hover:bg-sand';
  protected readonly square =
    'flex h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-lg hover:bg-sand aria-disabled:cursor-default aria-disabled:opacity-35';

  protected readonly fit = signal(DEFAULT_ROWS);
  protected readonly pageRows = computed(() => {
    const size = this.pageSize();
    return size === 'auto' ? this.fit() : size;
  });
  protected readonly dirty = computed(
    () => this.query() !== '' || this.filters().some((f) => f.value !== ''),
  );
  protected readonly filtered = computed(
    // Premier onglet à zéro sans filtre : il n'y a aucune donnée, quel que soit l'onglet.
    () =>
      this.dirty() ||
      (this.tabs().length > 0 && this.tab() !== this.tabs()[0].key && this.tabs()[0].count !== 0),
  );
  /** Lignes de toute la liste, sans onglet, recherche ni filtre : gardé pendant qu'un filtre est posé. */
  private readonly everything = linkedSignal<number | null, number | null>({
    source: () =>
      this.dirty() || this.status() !== 'ready' ? null : (this.tabs()[0]?.count ?? this.total()),
    computation: (count, previous) => count ?? previous?.value ?? null,
  });
  /** Toute la liste tient à l'écran : la carte s'y ajuste. Un onglet ou un filtre court la laisse en pleine hauteur. */
  protected readonly short = computed(() => (this.everything() ?? Infinity) <= this.fit());
  private readonly pageChecked = computed(
    () => this.rows().filter((row) => this.selected().has(this.rowId()(row))).length,
  );
  protected readonly pageSelected = computed(
    () => this.rows().length > 0 && this.pageChecked() === this.rows().length,
  );
  protected readonly pageMixed = computed(() => this.pageChecked() > 0 && !this.pageSelected());
  protected readonly selectionText = computed(() => selectionLabel(this.selectedCount()));
  protected readonly templates = computed(() =>
    Object.fromEntries(this.cells().map((c) => [c.uiCell(), c.template])),
  );
  protected readonly headTemplates = computed<Record<string, TemplateRef<unknown> | undefined>>(
    () => Object.fromEntries(this.heads().map((h) => [h.uiHead(), h.template])),
  );
  protected readonly announcement = computed(() => {
    if (this.status() !== 'ready') {
      return '';
    }
    const total = this.total();
    if (total === 0) {
      return '0 résultat';
    }
    return `${total} ${total > 1 ? 'résultats' : 'résultat'}, lignes ${rangeLabel(this.page(), this.pageRows(), total)}`;
  });

  /** Fiche atteinte par les flèches : le focus y reste, le titre est annoncé. */
  protected readonly stepped = signal(false);

  /** Où mettre le focus après le prochain changement de fiche ; `null` : ne pas y toucher. */
  private focusNext: 'detail' | 'row' | null = null;
  private lastOpen: string | null = null;

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      destroy.onDestroy(
        watchFit(this.host.nativeElement, (rows) => {
          this.fit.set(rows);
          this.fitChange.emit(rows);
        }),
      );
    });
    effect(() => {
      const id = this.openId();
      untracked(() => this.moveFocus(id));
    });
  }

  protected moveKey(event: KeyboardEvent, id: string): void {
    const way = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!way) {
      return;
    }
    event.preventDefault();
    const rows = this.rows();
    const index = rows.findIndex((row) => this.rowId()(row) === id);
    this.move(index, index + way);
  }

  protected dropped(event: CdkDragDrop<unknown>): void {
    this.move(event.previousIndex, event.currentIndex);
  }

  private move(from: number, to: number): void {
    const rows = this.rows();
    if (from === to || from < 0 || to < 0 || to >= rows.length || !this.canMove()(rows[to])) {
      return;
    }
    const id = this.rowId()(rows[from]);
    const name = this.rowLabel()(rows[from]);
    const position = this.page() * this.pageRows() + to + 1;
    this.moveNotice.set('');
    this.moved.emit({ id, target: this.rowId()(rows[to]), after: to > from });
    afterNextRender(
      () => {
        this.moveNotice.set(`« ${name} » déplacé en position ${position} sur ${this.total()}.`);
        this.element(`#move-${CSS.escape(id)}`)?.focus();
      },
      { injector: this.injector },
    );
  }

  private moveFocus(id: string | null): void {
    const closed = id === null ? this.lastOpen : null;
    this.lastOpen = id;
    const target = this.focusNext;
    this.focusNext = null;
    if (id !== null && target === 'detail') {
      afterNextRender(() => this.element('#list-detail-title')?.focus(), {
        injector: this.injector,
      });
    } else if (closed !== null) {
      // Fermée par une action (la ligne a quitté le résultat) : son contenu a déjà disparu avec le focus.
      const active = document.activeElement;
      const lost =
        target === 'row' ||
        !active ||
        active === document.body ||
        this.panel()?.nativeElement.contains(active);
      if (lost) {
        afterNextRender(() => (this.rowButton(closed) ?? this.card().nativeElement).focus(), {
          injector: this.injector,
        });
      }
    }
  }

  private element(selector: string): HTMLElement | null {
    return this.host.nativeElement.querySelector<HTMLElement>(selector);
  }

  private rowButton(id: string): HTMLElement | null {
    return this.element(`#row-${CSS.escape(id)}`);
  }

  protected format(value: number): string {
    return value.toLocaleString('fr-FR');
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected chooseTab(key: string): void {
    if (key !== this.tab()) {
      this.tabChange.emit(key);
    }
  }

  protected arrows(event: KeyboardEvent): void {
    const tabs = this.tabs();
    const rtl = getComputedStyle(this.host.nativeElement).direction === 'rtl';
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
    const current = tabs.findIndex((t) => t.key === this.tab());
    const target = {
      [forward]: (current + 1) % tabs.length,
      [backward]: (current - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    this.element(`#list-tab-${CSS.escape(tabs[target].key)}`)?.focus();
    this.chooseTab(tabs[target].key);
  }

  /** Le bouton « Effacer » disparaît : le focus passe à la recherche. */
  protected reset(): void {
    this.clear.emit();
    afterNextRender(() => this.element('input[type=search]')?.focus(), { injector: this.injector });
  }

  protected ariaSort(column: ListColumn): string | null {
    if (!column.sortable) {
      return null;
    }
    if (this.sort() !== column.key) {
      return 'none';
    }
    return this.direction() === 'asc' ? 'ascending' : 'descending';
  }

  protected arrow(key: string): string {
    if (this.sort() !== key) {
      return 'M2 5l3-3 3 3M2 9l3 3 3-3';
    }
    return this.direction() === 'asc' ? 'M2 6l3-3 3 3' : 'M2 8l3 3 3-3';
  }

  /** Premier clic sur une colonne : ordre croissant ; le suivant l'inverse. */
  protected sortBy(key: string): void {
    const reversed = this.sort() === key && this.direction() === 'asc';
    this.sortChange.emit({ sort: key, direction: reversed ? 'desc' : 'asc' });
  }

  protected alignOf(column: ListColumn): string {
    return column.align === 'end' ? 'text-end tabular-nums' : 'text-start';
  }

  protected hiddenOf(column: ListColumn): string {
    return HIDDEN[column.priority ?? 'primary'];
  }

  protected toggle(id: string): void {
    const selected = new Set(this.selected());
    if (!selected.delete(id)) {
      selected.add(id);
    }
    this.selectionChange.emit(selected);
  }

  protected togglePage(): void {
    const selected = new Set(this.selected());
    const remove = this.pageSelected();
    for (const row of this.rows()) {
      const id = this.rowId()(row);
      if (remove) {
        selected.delete(id);
      } else {
        selected.add(id);
      }
    }
    this.selectionChange.emit(selected);
  }

  /** « Sélectionner les {n} » disparaît ensuite : le focus passe à la croix, dans la même barre. */
  protected chooseAll(): void {
    this.element('[data-list-unselect]')?.focus();
    this.selectAll.emit();
  }

  protected unselect(): void {
    this.selectionChange.emit(new Set());
    afterNextRender(() => (this.element('thead input') ?? this.card().nativeElement).focus(), {
      injector: this.injector,
    });
  }

  /** Un changement refusé par l'écran : les champs reprennent les valeurs réellement appliquées. */
  syncControls(): void {
    const set = (selector: string, value: string) => {
      const field = this.host.nativeElement.querySelector<HTMLInputElement | HTMLSelectElement>(
        selector,
      );
      if (field) {
        field.value = value;
      }
    };
    set('input[type=search]', this.query());
    set('select[aria-label="Lignes par page"]', String(this.pageSize()));
    for (const filter of this.filters()) {
      set(`#list-filter-${CSS.escape(filter.key)}`, filter.value);
    }
  }

  /** Focus sur la carte, quand la commande utilisée a disparu : elle reste même si la liste se vide. */
  focusList(): void {
    afterNextRender(() => this.card().nativeElement.focus(), { injector: this.injector });
  }

  protected clickRow(event: Event, id: string): void {
    // La case, le bouton du titre et tout autre contrôle gardent leur propre effet.
    if (!(event.target as Element).closest('input, button, a, td:first-child')) {
      this.openRow(id);
    }
  }

  /** Un second clic sur la ligne ouverte ferme sa fiche. */
  protected openRow(id: string): void {
    if (id === this.openId()) {
      this.closeDetail();
      return;
    }
    this.stepped.set(false);
    this.focusNext = 'detail';
    this.open.emit(id);
  }

  protected step(possible: boolean, way: OutputEmitterRef<void>): void {
    if (possible) {
      this.stepped.set(true);
      way.emit();
    }
  }

  protected closeDetail(): void {
    this.stepped.set(false);
    this.focusNext = 'row';
    this.close.emit();
  }

  protected escape(event: Event): void {
    // Un dialogue ouvert depuis la fiche se ferme seul.
    // Dans la recherche ou un filtre, Échap vide le champ ou referme la liste.
    const target = event.target as HTMLInputElement;
    if (
      this.openId() === null ||
      target.closest('dialog, select') ||
      (target.matches('input[type=search]') && target.value !== '')
    ) {
      return;
    }
    this.closeDetail();
  }
}
