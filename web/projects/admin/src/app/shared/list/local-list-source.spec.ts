import { ListQuery } from './list-state';
import { localListSource } from './local-list-source';

interface Row {
  id: string;
  name: string;
  team: string;
}

describe('localListSource', () => {
  const rows: Row[] = [
    { id: '1', name: 'Binta', team: 'A' },
    { id: '2', name: 'Awa', team: 'B' },
    { id: '3', name: 'Cheikh', team: 'A' },
  ];
  const source = localListSource<Row>({
    id: (r) => r.id,
    rows: () => rows,
    tabs: { ALL: () => true, A: (r) => r.team === 'A' },
    matches: (r, q) => r.name.toLowerCase().includes(q.toLowerCase()),
    filters: { team: (r, v) => r.team === v },
    sorts: { NAME: (a, b) => a.name.localeCompare(b.name) },
    message: () => 'Échec.',
  });
  const query = (patch: Partial<ListQuery> = {}): ListQuery => ({
    tab: 'ALL',
    q: '',
    filters: {},
    sort: 'NAME',
    direction: 'asc',
    page: 0,
    size: 2,
    ...patch,
  });

  it('trie, pagine et ramène à la dernière page existante', async () => {
    const first = await source.load(query());
    expect(first.items.map((r) => r.name)).toEqual(['Awa', 'Binta']);
    expect(first.total).toBe(3);
    const past = await source.load(query({ page: 5 }));
    expect([past.page, past.items.map((r) => r.name)]).toEqual([1, ['Cheikh']]);
  });

  it('compte les onglets sur la recherche et les filtres, puis applique l’onglet', async () => {
    const result = await source.load(query({ tab: 'A', q: 'b' }));
    expect(result.tabs).toEqual({ ALL: 1, A: 1 });
    expect((await source.load(query({ filters: { team: 'B' } }))).tabs).toEqual({ ALL: 1, A: 0 });
    expect(await source.ids(query({ tab: 'A', direction: 'desc' }))).toEqual(['3', '1']);
  });
});
