import { ListResult, ListSource } from './list-state';

/** Liste entièrement chargée par l'écran (quelques dizaines de lignes) : onglets, filtres, tri et pages faits sur place. */
export interface LocalList<Row> {
  id(row: Row): string;
  /** Toutes les lignes, lues à chaque requête : l'écran les garde. */
  rows(): Promise<readonly Row[]> | readonly Row[];
  /** Condition de chaque onglet, `true` pour « Tous ». */
  tabs: Readonly<Record<string, (row: Row) => boolean>>;
  matches(row: Row, query: string): boolean;
  filters: Readonly<Record<string, (row: Row, value: string) => boolean>>;
  /** Comparaison croissante de chaque colonne triable ; `direction: desc` l'inverse. */
  sorts: Readonly<Record<string, (a: Row, b: Row) => number>>;
  message(error: unknown): string;
}

export function localListSource<Row>(list: LocalList<Row>): ListSource<Row, ListResult<Row>> {
  /** Recherche et filtres appliqués : la base sur laquelle les onglets sont comptés. */
  const found = async (q: string, filters: Readonly<Record<string, string>>) =>
    (await list.rows()).filter(
      (row) =>
        (!q || list.matches(row, q)) &&
        Object.entries(filters).every(
          ([key, value]) => !value || !list.filters[key] || list.filters[key](row, value),
        ),
    );
  const ordered = (rows: Row[], tab: string, sort: string, direction: 'asc' | 'desc') => {
    const way = direction === 'desc' ? -1 : 1;
    const compare = list.sorts[sort];
    return rows.filter(list.tabs[tab] ?? (() => true)).sort((a, b) => way * (compare?.(a, b) ?? 0));
  };
  return {
    id: (row) => list.id(row),
    message: (error) => list.message(error),
    async load(query) {
      const base = await found(query.q, query.filters);
      const all = ordered(base, query.tab, query.sort, query.direction);
      const page = Math.min(query.page, Math.max(0, Math.ceil(all.length / query.size) - 1));
      return {
        items: all.slice(page * query.size, (page + 1) * query.size),
        page,
        total: all.length,
        tabs: Object.fromEntries(
          Object.entries(list.tabs).map(([key, keep]) => [key, base.filter(keep).length]),
        ),
      };
    },
    async ids(query) {
      const base = await found(query.q, query.filters);
      return ordered(base, query.tab, query.sort, query.direction).map((row) => list.id(row));
    },
  };
}
