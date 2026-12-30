import { computed, signal } from '@angular/core';
import { ListPageSize, ListStatus, SortDirection } from 'ui';

/** Ce que l'écran demande à l'API ; un filtre vide n'est pas appliqué. */
export interface ListQuery {
  tab: string;
  q: string;
  filters: Readonly<Record<string, string>>;
  sort: string;
  direction: SortDirection;
  page: number;
  size: number;
}

export interface ListResult<Row> {
  items: Row[];
  /** Page réellement servie : la dernière existante si la page demandée a disparu. */
  page: number;
  total: number;
  tabs: Readonly<Record<string, number>>;
}

export interface ListSource<Row, Result extends ListResult<Row>> {
  id(row: Row): string;
  load(query: ListQuery): Promise<Result>;
  /** Identifiants de tout le résultat, dans l'ordre de la liste. */
  ids(query: ListQuery): Promise<string[]>;
  /** Message en français d'un échec. */
  message(error: unknown): string;
  /** Saisie en cours dans la fiche : sa ligne sortie du résultat ne la referme pas. */
  holds?(): boolean;
}

/** Départ de la liste : `tab` est « Toutes », seul onglet sans condition. */
export interface ListDefaults {
  tab: string;
  sort: string;
  direction: SortDirection;
}

const SEARCH_DELAY = 250;

/**
 * État d'une liste sur ordinateur (SPEC 011.2, R-02) : requête, page, tri, sélection et ligne ouverte. L'écran le garde
 * tant qu'il est monté, donc aussi pendant une page enfant. Une réponse périmée est ignorée. La première requête attend
 * la mesure de la place disponible ({@link fitted}).
 */
/** Fiche d'une ligne en cours de création : hors du résultat, elle n'est pas refermée par une relecture. */
export const NEW_ROW = 'new';

export class ListState<Row, Result extends ListResult<Row> = ListResult<Row>> {
  readonly tab = signal('');
  /** Texte de la recherche tel que saisi ; la requête part après une courte pause. */
  readonly query = signal('');
  readonly filters = signal<Readonly<Record<string, string>>>({});
  readonly sort = signal('');
  readonly direction = signal<SortDirection>('asc');
  readonly page = signal(0);
  readonly pageSize = signal<ListPageSize>('auto');
  readonly result = signal<Result | null>(null);
  readonly status = signal<ListStatus>('loading');
  readonly error = signal<string | null>(null);
  readonly openId = signal<string | null>(null);
  readonly selected = signal<ReadonlySet<string>>(new Set());

  /** Résultat courant complet, relu seulement quand une sélection doit y être comparée ; `null` : tout convient. */
  private readonly matching = signal<ReadonlySet<string> | null>(null);
  private readonly fit = signal<number | null>(null);
  /** Rang de la ligne ouverte dans tout le résultat ; `null` : inconnu (elle n'est pas sur la page). */
  private readonly position = signal<number | null>(null);
  /** La fiche gardée ouverte a quitté le résultat : son rang est désormais celui de la ligne suivante. */
  private readonly gone = signal(false);
  /** Page réellement affichée : pendant un chargement, `page` est déjà la suivante. */
  private shown = { page: 0, size: 1 };
  /** Le résultat ou l'ordre a pu changer : à comparer dès le prochain chargement réussi, quel qu'il soit. */
  private due = false;
  private request = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  readonly rows = computed<readonly Row[]>(() => this.result()?.items ?? []);
  readonly total = computed(() => this.result()?.total ?? 0);
  readonly tabs = computed(() => this.result()?.tabs ?? {});
  readonly openRow = computed(
    () => this.rows().find((row) => this.source.id(row) === this.openId()) ?? null,
  );
  /** Lignes choisies qui répondent encore à la recherche : seules comptées, traitées et exportées. */
  readonly selection = computed<readonly string[]>(() => {
    const matching = this.matching();
    return [...this.selected()].filter((id) => !matching || matching.has(id));
  });
  readonly hasPrevious = computed(() => (this.position() ?? 0) > 0);
  readonly hasNext = computed(() => {
    const position = this.position();
    return position !== null && position + (this.gone() ? 0 : 1) < this.total();
  });

  constructor(
    private readonly source: ListSource<Row, Result>,
    private readonly defaults: ListDefaults,
  ) {
    this.tab.set(defaults.tab);
    this.sort.set(defaults.sort);
    this.direction.set(defaults.direction);
  }

  private size(): number {
    const size = this.pageSize();
    return size === 'auto' ? (this.fit() ?? 10) : size;
  }

  /** Requête courante ; aussi envoyée avec un export ou une action groupée. */
  current(): ListQuery {
    return {
      tab: this.tab(),
      q: this.query().trim(),
      filters: this.filters(),
      sort: this.sort(),
      direction: this.direction(),
      page: this.page(),
      size: this.size(),
    };
  }

  /** Place disponible mesurée : première requête, puis page recalculée pour garder la première ligne visible. */
  async fitted(rows: number): Promise<void> {
    const before = this.fit();
    if (before === rows) {
      return;
    }
    this.fit.set(rows);
    if (before === null) {
      await this.load(true);
    } else if (this.pageSize() === 'auto') {
      this.page.set(Math.floor((this.page() * before) / rows));
      await this.load(false);
    }
  }

  async setTab(tab: string): Promise<void> {
    this.tab.set(tab);
    await this.restart();
  }

  async setFilter(key: string, value: string): Promise<void> {
    this.filters.update((filters) => ({ ...filters, [key]: value }));
    await this.restart();
  }

  /** Nouvel onglet ou filtre : page 1, sélection vidée. */
  private async restart(): Promise<void> {
    this.unselect();
    this.page.set(0);
    await this.load(true);
  }

  search(text: string): void {
    this.query.set(text);
    this.page.set(0);
    this.due = true;
    // Une réponse encore attendue porterait sur l'ancienne recherche.
    this.request++;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.load(true), SEARCH_DELAY);
  }

  async clear(): Promise<void> {
    this.query.set('');
    this.filters.set({});
    this.tab.set(this.defaults.tab);
    await this.restart();
  }

  async sortBy(sort: string, direction: SortDirection): Promise<void> {
    this.sort.set(sort);
    this.direction.set(direction);
    this.page.set(0);
    // La ligne ouverte change de rang.
    await this.load(true);
  }

  async goTo(page: number): Promise<void> {
    this.page.set(page);
    await this.load(false);
  }

  async resize(size: ListPageSize): Promise<void> {
    this.pageSize.set(size);
    this.page.set(0);
    await this.load(false);
  }

  /** Relit la page après un changement des données ou un échec. Sans effet avant la première mesure. */
  async reload(): Promise<void> {
    if (this.fit() !== null) {
      await this.load(true);
    }
  }

  /** `compare` : le résultat a pu changer ; la ligne ouverte et la sélection sont comparées au nouveau. */
  private async load(compare: boolean): Promise<void> {
    clearTimeout(this.timer);
    this.due ||= compare;
    const request = ++this.request;
    const query = this.current();
    this.status.set('loading');
    try {
      const result = await this.source.load(query);
      if (request !== this.request) {
        return;
      }
      this.result.set(result);
      this.page.set(result.page);
      this.shown = { page: result.page, size: query.size };
      this.error.set(null);
      this.status.set('ready');
      this.locate();
      if (this.due) {
        await this.compare(query, request);
      }
    } catch (error) {
      if (request === this.request) {
        this.error.set(this.source.message(error));
        this.status.set('error');
      }
    }
  }

  /** Rang de la ligne ouverte, connu dès qu'elle est sur la page. */
  private locate(): void {
    const index = this.rows().findIndex((row) => this.source.id(row) === this.openId());
    if (index >= 0) {
      this.gone.set(false);
      this.position.set(this.shown.page * this.shown.size + index);
    }
  }

  private async compare(query: ListQuery, request: number): Promise<void> {
    const open = this.openId();
    const away = open !== null && open !== NEW_ROW && this.openRow() === null;
    const held = away && !!this.source.holds?.();
    if (!away && this.selected().size === 0) {
      this.matching.set(null);
      this.due = false;
      return;
    }
    if (away && !held) {
      this.position.set(null);
    }
    let ids: readonly string[] | null;
    try {
      ids = await this.source.ids(query);
    } catch {
      // Résultat trop long pour être relu : l'API refait de toute façon l'intersection à chaque action.
      ids = null;
    }
    if (request !== this.request) {
      return;
    }
    this.due = false;
    this.matching.set(ids && new Set(ids));
    if (away && ids && this.openId() === open) {
      const index = ids.indexOf(open);
      if (index >= 0) {
        this.gone.set(false);
        this.position.set(index);
      } else if (held) {
        this.gone.set(true);
      } else {
        this.close();
      }
    }
  }

  // ------------------------------------------------------------------ sélection

  select(ids: ReadonlySet<string>): void {
    // Une ligne cochée est à l'écran : elle fait partie du résultat.
    const added = [...ids].filter((id) => !this.selected().has(id));
    const matching = this.matching();
    if (matching && added.length) {
      this.matching.set(new Set([...matching, ...added]));
    }
    this.selected.set(ids);
  }

  async selectAll(): Promise<void> {
    const request = this.request;
    const ids = await this.source.ids(this.current());
    if (request === this.request) {
      this.matching.set(null);
      this.selected.set(new Set(ids));
    }
  }

  /** Lignes à exporter, dans l'ordre de l'écran : la sélection, sinon tout le résultat filtré. */
  async exportIds(): Promise<string[]> {
    const all = await this.source.ids(this.current());
    const chosen = new Set(this.selection());
    return chosen.size ? all.filter((id) => chosen.has(id)) : [...all];
  }

  unselect(): void {
    this.matching.set(null);
    this.selected.set(new Set());
  }

  // ------------------------------------------------------------------ fiche

  open(id: string): void {
    // Autre ligne, hors de la page : son rang est inconnu, pas celui de la précédente.
    if (this.openId() !== id) {
      this.gone.set(false);
      this.position.set(null);
    }
    this.openId.set(id);
    this.locate();
  }

  close(): void {
    this.openId.set(null);
    this.gone.set(false);
    this.position.set(null);
  }

  /** Ligne voisine (−1 ou +1) dans l'ordre de la liste ; charge la page voisine si besoin. */
  async step(way: -1 | 1): Promise<void> {
    const position = this.position();
    // Pendant un chargement, les lignes à l'écran ne sont pas celles de la page demandée.
    if (
      this.status() !== 'ready' ||
      position === null ||
      !(way > 0 ? this.hasNext() : this.hasPrevious())
    ) {
      return;
    }
    const from = this.openId();
    const target = position + (this.gone() && way > 0 ? 0 : way);
    const page = Math.floor(target / this.size());
    if (page !== this.page()) {
      this.page.set(page);
      await this.load(false);
      // Fiche fermée ou autre ligne ouverte pendant le chargement : ce dernier choix l'emporte.
      if (this.status() !== 'ready' || this.page() !== page || this.openId() !== from) {
        return;
      }
    }
    const row = this.rows()[target % this.size()];
    if (row) {
      this.open(this.source.id(row));
    }
  }
}
