import { ListQuery, ListResult, ListState } from './list-state';

interface Item {
  id: string;
  group: string;
}

/** 25 lignes « r0 » à « r24 », une sur deux dans le groupe « even » ; la recherche porte sur l'identifiant. */
class FakeApi {
  data: Item[] = Array.from({ length: 25 }, (_, i) => ({
    id: `r${i}`,
    group: i % 2 ? 'odd' : 'even',
  }));
  readonly calls: ListQuery[] = [];
  idsCalls = 0;
  fail = false;
  /** Réponses retenues, pour les faire arriver dans le désordre. */
  hold: (() => void)[] | null = null;

  private filtered(query: ListQuery): Item[] {
    return this.data.filter(
      (row) =>
        (query.tab === 'ALL' || row.group === query.tab) &&
        (!query.filters['group'] || row.group === query.filters['group']) &&
        row.id.includes(query.q),
    );
  }

  readonly source = {
    id: (row: Item) => row.id,
    message: () => 'Échec.',
    load: async (query: ListQuery): Promise<ListResult<Item>> => {
      this.calls.push(query);
      if (this.hold) {
        await new Promise<void>((resolve) => this.hold!.push(resolve));
      }
      if (this.fail) {
        throw new Error();
      }
      const all = this.filtered(query);
      if (query.direction === 'desc') {
        all.reverse();
      }
      const page = Math.min(query.page, Math.max(0, Math.ceil(all.length / query.size) - 1));
      return {
        items: all.slice(page * query.size, (page + 1) * query.size),
        page,
        total: all.length,
        tabs: { ALL: all.length },
      };
    },
    ids: async (query: ListQuery): Promise<string[]> => {
      this.idsCalls++;
      const ids = this.filtered(query).map((row) => row.id);
      return query.direction === 'desc' ? ids.reverse() : ids;
    },
  };
}

describe('ListState (SPEC 011.2)', () => {
  let api: FakeApi;
  let list: ListState<Item>;
  const ids = () => list.rows().map((row) => row.id);
  const flush = async () => {
    for (let i = 0; i < 6; i++) {
      await Promise.resolve();
    }
  };
  const search = async (text: string) => {
    list.search(text);
    vi.advanceTimersByTime(250);
    await flush();
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    api = new FakeApi();
    list = new ListState(api.source, { tab: 'ALL', sort: 'date', direction: 'asc' });
    await list.fitted(10);
  });
  afterEach(() => vi.useRealTimers());

  it('la première requête attend la mesure', async () => {
    const other = new ListState(api.source, { tab: 'ALL', sort: 'date', direction: 'asc' });
    await other.reload();
    expect(api.calls).toHaveLength(1);
    await other.fitted(7);
    expect(api.calls.at(-1)).toMatchObject({ page: 0, size: 7 });
  });

  it('« Auto » recalculé garde la première ligne visible à l’écran', async () => {
    await list.goTo(1); // r10 à r19
    await list.fitted(8);
    expect(list.page()).toBe(1);
    expect(ids()).toContain('r10');
    await list.resize(25);
    const calls = api.calls.length;
    await list.fitted(6); // nombre fixe : la hauteur ne change rien
    expect(api.calls).toHaveLength(calls);
  });

  it('onglet, filtre, tri et nombre de lignes reviennent à la page 1', async () => {
    for (const change of [
      () => list.setTab('even'),
      () => list.setFilter('group', 'even'),
      () => list.sortBy('label', 'desc'),
      () => list.resize(10),
    ]) {
      await list.goTo(1);
      expect(list.page()).toBe(1);
      await change();
      expect(list.page()).toBe(0);
    }
    expect(api.calls.at(-1)).toMatchObject({ sort: 'label', direction: 'desc', tab: 'even' });
  });

  it('la recherche attend 250 ms après la dernière frappe', async () => {
    const before = api.calls.length;
    list.search('r');
    vi.advanceTimersByTime(200);
    list.search('r1');
    vi.advanceTimersByTime(249);
    expect(api.calls).toHaveLength(before);
    vi.advanceTimersByTime(1);
    await flush();
    expect(api.calls).toHaveLength(before + 1);
    expect(api.calls.at(-1)!.q).toBe('r1');
  });

  it('une réponse périmée est ignorée', async () => {
    api.hold = [];
    const slow = list.setTab('even');
    const fast = list.setTab('odd');
    api.hold[1]();
    await fast;
    api.hold[0]();
    await slow;
    expect(list.rows().every((row) => row.group === 'odd')).toBe(true);
  });

  it('un échec garde filtres et sélection ; « Réessayer » relit', async () => {
    await list.setFilter('group', 'even');
    list.select(new Set(['r2']));
    api.fail = true;
    await list.goTo(1);
    expect(list.status()).toBe('error');
    expect(list.error()).toBe('Échec.');
    expect(list.filters()).toEqual({ group: 'even' });
    expect(list.selection()).toEqual(['r2']);
    api.fail = false;
    await list.reload();
    expect(list.status()).toBe('ready');
  });

  it('« Effacer » rétablit la liste complète', async () => {
    await list.setTab('even');
    await list.setFilter('group', 'odd');
    expect(list.total()).toBe(0);
    await list.clear();
    expect(list.total()).toBe(25);
    expect(list.tab()).toBe('ALL');
  });

  it('page disparue : la dernière existante s’affiche', async () => {
    await list.goTo(2);
    api.data = api.data.slice(0, 12);
    await list.reload();
    expect(list.page()).toBe(1);
    expect(ids()).toEqual(['r10', 'r11']);
  });

  it('suivante et précédente passent d’une page à l’autre, avec des bornes (US2-2)', async () => {
    list.open('r0');
    expect(list.hasPrevious()).toBe(false);
    await list.step(-1);
    expect(list.openId()).toBe('r0');
    list.open('r9');
    await list.step(1);
    expect(list.openId()).toBe('r10');
    expect(list.page()).toBe(1);
    await list.step(-1);
    expect(list.openId()).toBe('r9');
    expect(list.page()).toBe(0);
    await list.goTo(2);
    list.open('r24');
    expect(list.hasNext()).toBe(false);
  });

  it('fermer la fiche pendant le chargement de la page voisine ne la rouvre pas', async () => {
    list.open('r9');
    api.hold = [];
    const step = list.step(1);
    list.close();
    api.hold[0]();
    await step;
    expect(list.openId()).toBeNull();
  });

  it('deux « Ligne suivante » pendant un chargement ne sautent pas à une autre opération (US2-2)', async () => {
    list.open('r9');
    api.hold = [];
    const steps = [list.step(1), list.step(1)];
    expect(api.hold).toHaveLength(1);
    api.hold[0]();
    await Promise.all(steps);
    expect(list.openId()).toBe('r10');
    api.hold = null;
    await list.step(1);
    expect(list.openId()).toBe('r11');
  });

  it('après un tri, la ligne ouverte retrouve son rang et ses voisines', async () => {
    list.open('r1');
    await list.sortBy('label', 'desc');
    expect(ids()).not.toContain('r1');
    expect(list.hasPrevious()).toBe(true);
    expect(list.hasNext()).toBe(true);
    await list.step(1);
    expect(list.openId()).toBe('r0');
  });

  it('une comparaison interrompue par un changement de page est reprise', async () => {
    list.open('r1');
    list.search('r2');
    await list.goTo(0); // avant la fin de la pause de saisie
    expect(list.openId()).toBeNull();
  });

  it('la fiche reste ouverte au changement de page et suit sa vraie place', async () => {
    list.open('r3');
    await list.goTo(2);
    expect(list.openId()).toBe('r3');
    await list.step(1);
    expect(list.openId()).toBe('r4');
    expect(list.page()).toBe(0);
  });

  it('la fiche se ferme quand sa ligne quitte le résultat, pas quand elle change de page', async () => {
    list.open('r1');
    await search('r2');
    expect(list.openId()).toBeNull();
    await list.clear();
    list.open('r3');
    api.data = [
      ...Array.from({ length: 10 }, (_, i) => ({ id: `n${i}`, group: 'odd' })),
      ...api.data,
    ];
    await list.reload();
    expect(ids()).not.toContain('r3');
    expect(list.openId()).toBe('r3');
    // Son nouveau rang est retrouvé : la voisine reste la bonne.
    await list.step(1);
    expect(list.openId()).toBe('r4');
  });

  it('fiche gardée ouverte hors du résultat : « suivante » ne saute aucune ligne (SPEC 034, US2-7)', async () => {
    const held = new ListState(
      { ...api.source, holds: () => true },
      { tab: 'ALL', sort: 'date', direction: 'asc' },
    );
    await held.fitted(10);
    held.open('r3');
    api.data = api.data.filter((row) => row.id !== 'r3');
    await held.reload();
    expect(held.openId()).toBe('r3');
    await held.step(1);
    expect(held.openId()).toBe('r4');
  });

  it('la sélection est gardée par page et tri, vidée par onglet et filtre (US3-3)', async () => {
    list.select(new Set(['r1', 'r2']));
    await list.goTo(1);
    await list.sortBy('label', 'desc');
    expect(list.selection()).toEqual(['r1', 'r2']);
    await list.setTab('even');
    expect(list.selection()).toEqual([]);
    list.select(new Set(['r2']));
    await list.setFilter('group', 'even');
    expect(list.selection()).toEqual([]);
  });

  it('la recherche réduit la sélection au résultat ; la ligne redevenue visible retrouve sa coche', async () => {
    list.select(new Set(['r1', 'r2']));
    await search('r2');
    expect(list.selection()).toEqual(['r2']);
    list.select(new Set([...list.selected(), 'r20']));
    expect(list.selection()).toEqual(['r2', 'r20']);
    await search('');
    expect(list.selection()).toEqual(['r1', 'r2', 'r20']);
  });

  it('« Sélectionner les {n} » prend tout le résultat filtré (US3-2)', async () => {
    await list.setTab('even');
    await list.selectAll();
    expect(list.selection()).toHaveLength(13);
  });

  it('sans sélection ni fiche, aucune lecture supplémentaire', async () => {
    await list.setTab('even');
    await search('r1');
    expect(api.idsCalls).toBe(0);
  });
});
