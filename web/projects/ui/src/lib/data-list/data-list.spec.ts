import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { verifyAccessibility } from '../testing/axe';
import { UiCell, UiDataList, UiHead } from './data-list';
import { ListColumn, ListFilter, ListStatus, SortDirection } from './data-list.models';

interface Item {
  id: string;
  label: string;
  amount: number;
}

const COLUMNS: ListColumn[] = [
  { key: 'label', label: 'Libellé', width: '60%', sortable: true, title: true },
  { key: 'amount', label: 'Montant', width: '20%', sortable: true, align: 'end' },
  { key: 'note', label: 'Note', width: '20%', priority: 'optional' },
];

@Component({
  imports: [UiDataList, UiCell],
  template: `
    <div [dir]="dir()">
      <ui-data-list
        label="Opérations"
        [columns]="columns"
        [rows]="rows()"
        [rowId]="rowId"
        [rowLabel]="rowLabel"
        [tabs]="tabs()"
        [tab]="tab()"
        [query]="query()"
        [filters]="filters()"
        [total]="total()"
        [page]="page()"
        [sort]="sort()"
        [direction]="direction()"
        [selected]="selected()"
        [selectedCount]="selected().size"
        [actions]="[{ key: 'validate', label: 'Valider' }]"
        [openId]="openId()"
        [hasPrevious]="openId() === 'b'"
        [hasNext]="openId() === 'a'"
        [detailTitle]="openId() ? 'Fiche ' + openId() : ''"
        [status]="status()"
        error="Connexion perdue."
        [exportable]="exportable()"
        [movable]="movable()"
        handleColumn="amount"
        (moved)="log('moved', $event)"
        (tabChange)="log('tab', $event); tab.set($event)"
        (queryChange)="log('query', $event); query.set($event)"
        (filterChange)="log('filter', $event)"
        (clear)="log('clear')"
        (sortChange)="log('sort', $event); sort.set($event.sort); direction.set($event.direction)"
        (selectionChange)="selected.set($event)"
        (selectAll)="log('selectAll')"
        (action)="log('action', $event)"
        (open)="openId.set($event)"
        (close)="openId.set(null)"
        (previous)="openId.set('a')"
        (next)="openId.set('b')"
        (retry)="log('retry')"
        (fitChange)="log('fit', $event)"
      >
        <ng-template uiCell="label" let-row>{{ row.label }}</ng-template>
        <ng-template uiCell="amount" let-row>{{ row.amount }}</ng-template>
        <ng-template uiCell="note">—</ng-template>
        @if (openId()) {
          <p uiListDetail id="body">Corps</p>
        }
      </ui-data-list>
    </div>
  `,
})
class Host {
  readonly columns = COLUMNS;
  readonly tabs = signal([
    { key: 'ALL', label: 'Toutes', count: 52 },
    { key: 'PENDING', label: 'À valider', count: 2 },
    { key: 'INCOME', label: 'Recettes', count: 14 },
  ]);
  readonly dir = signal('ltr');
  readonly movable = signal(false);
  readonly rows = signal<Item[]>([
    { id: 'a', label: 'Cahiers', amount: -8500 },
    { id: 'b', label: 'Taxi', amount: -1200 },
  ]);
  readonly tab = signal('ALL');
  readonly query = signal('');
  readonly filters = signal<ListFilter[]>([
    { key: 'account', label: 'Compte', value: '', options: [{ value: 'a1', label: 'Espèces' }] },
  ]);
  readonly total = signal(52);
  readonly page = signal(0);
  readonly sort = signal('amount');
  readonly direction = signal<SortDirection>('desc');
  readonly selected = signal<ReadonlySet<string>>(new Set());
  readonly openId = signal<string | null>(null);
  readonly status = signal<ListStatus>('ready');
  readonly exportable = signal(true);
  readonly events: unknown[][] = [];
  readonly rowId = (row: Item) => row.id;
  readonly rowLabel = (row: Item) => row.label;
  log(...event: unknown[]) {
    this.events.push(event);
  }
}

@Component({
  imports: [UiCell, UiDataList, UiHead],
  template: `
    <ui-data-list
      label="Mois"
      [columns]="columns"
      [rows]="rows"
      [rowId]="rowId"
      [rowLabel]="rowLabel"
      [tabs]="[]"
      tab="ALL"
      [page]="0"
      sort="label"
      direction="asc"
      [total]="1"
      current="b"
    >
      <ng-template uiHead="months">S O</ng-template>
      <ng-template uiCell="label" let-row>{{ row.label }}</ng-template>
      <ng-template uiCell="months">✓</ng-template>
    </ui-data-list>
  `,
})
class HeadHost {
  readonly columns: ListColumn[] = [
    { key: 'label', label: 'Membre', width: '60%', title: true },
    { key: 'months', label: 'Libellé caché', width: '40%' },
  ];
  readonly rows: Item[] = [{ id: 'b', label: 'Taxi', amount: 0 }];
  readonly rowId = (row: Item) => row.id;
  readonly rowLabel = (row: Item) => row.label;
}

describe('UiDataList', () => {
  let fixture: ComponentFixture<Host>;
  const host = () => fixture.componentInstance;
  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;
  const button = (name: string) =>
    [...root().querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent!).trim() === name,
    )!;
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const press = async (element: HTMLElement, key: string) => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    await settle();
  };
  const click = async (element: HTMLElement) => {
    element.click();
    await settle();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(root());
    await settle();
  });
  afterEach(() => root().remove());

  it('montre onglets et nombres, « Exporter », recherche, filtres, tableau et pied (US1-1)', () => {
    const tabs = [...root().querySelectorAll('[role=tab]')].map((t) =>
      t.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(tabs).toEqual(['Toutes 52', 'À valider 2', 'Recettes 14']);
    expect(q('[data-list-export]')).toBeTruthy();
    expect(q('input[type=search]')).toBeTruthy();
    expect(q('select[aria-label="Compte"]')).toBeTruthy();
    expect(root().querySelectorAll('tbody tr')).toHaveLength(2);
    expect(q('[data-list-range]').textContent).toBe('1 à 10 sur 52');
    expect(host().events).toContainEqual(['fit', 10]);
  });

  it('le menu d’export est absent sans le droit d’exporter (FR-009)', async () => {
    host().exportable.set(false);
    await settle();
    expect(q('[data-list-export]')).toBeNull();
  });

  it('tri : croissant au premier clic, inversé au second, sens annoncé (US1-4)', async () => {
    const header = () => q('thead th:nth-child(2)');
    expect(header().getAttribute('aria-sort')).toBe('none');
    await click(header().querySelector('button')!);
    expect(header().getAttribute('aria-sort')).toBe('ascending');
    await click(header().querySelector('button')!);
    expect(header().getAttribute('aria-sort')).toBe('descending');
    expect(q('thead th:nth-child(3)').getAttribute('aria-sort')).toBe('none');
    expect(q('thead th:nth-child(4)').hasAttribute('aria-sort')).toBe(false);
  });

  it('un changement refusé : les champs reprennent les valeurs appliquées (SPEC 011.3)', () => {
    const search = q<HTMLInputElement>('input[type=search]');
    const account = q<HTMLSelectElement>('select[aria-label="Compte"]');
    search.value = 'refusé';
    account.value = 'a1';

    fixture.debugElement.query(By.directive(UiDataList)).componentInstance.syncControls();

    expect(search.value).toBe('');
    expect(account.value).toBe('');
  });

  it('« Effacer » n’apparaît qu’avec une recherche ou un filtre (US1-6)', async () => {
    expect(button('Effacer')).toBeUndefined();
    const search = q<HTMLInputElement>('input[type=search]');
    search.value = 'ete';
    search.dispatchEvent(new Event('input'));
    await settle();
    expect(host().events).toContainEqual(['query', 'ete']);
    await click(button('Effacer'));
    expect(host().events).toContainEqual(['clear']);
    expect(document.activeElement).toBe(search);
    const select = q<HTMLSelectElement>('select[aria-label="Compte"]');
    select.value = 'a1';
    select.dispatchEvent(new Event('change'));
    expect(host().events).toContainEqual(['filter', { key: 'account', value: 'a1' }]);
  });

  it('aucun résultat : message et « Effacer les filtres » ; liste vide : autre message (US1-7)', async () => {
    host().rows.set([]);
    host().total.set(0);
    await settle();
    expect(q('[data-list-empty]').textContent).toContain('Aucune ligne');
    expect(q('[data-list-none]')).toBeNull();
    host().query.set('zzz');
    await settle();
    expect(q('[data-list-none]').textContent).toContain('Aucun résultat pour ces filtres');
    expect(q('[role=status]').textContent).toBe('0 résultat');
    await click(button('Effacer les filtres'));
    expect(host().events).toContainEqual(['clear']);
  });

  it('échec de chargement : message et « Réessayer »', async () => {
    host().status.set('error');
    await settle();
    expect(q('[role=alert]').textContent).toContain('Connexion perdue.');
    await click(button('Réessayer'));
    expect(host().events).toContainEqual(['retry']);
  });

  it('onglets aux flèches, inversées de droite à gauche (FR-010)', async () => {
    q('#list-tab-ALL').focus();
    await press(q('#list-tab-ALL'), 'ArrowRight');
    expect(host().tab()).toBe('PENDING');
    expect(document.activeElement).toBe(q('#list-tab-PENDING'));
    await press(q('#list-tab-PENDING'), 'End');
    expect(host().tab()).toBe('INCOME');
    await press(q('#list-tab-INCOME'), 'ArrowRight');
    expect(host().tab()).toBe('ALL');
    expect(root().querySelectorAll('[role=tab][tabindex="0"]')).toHaveLength(1);
    fixture.nativeElement.querySelector('div').style.direction = 'rtl';
    await press(q('#list-tab-ALL'), 'ArrowLeft');
    expect(host().tab()).toBe('PENDING');
  });

  it('un clic sur la ligne ou son titre ouvre la fiche, focus sur son titre (US2-1)', async () => {
    await click(q('tr[data-row="b"] td:last-child'));
    expect(host().openId()).toBe('b');
    expect(q('tr[data-row="b"]').hasAttribute('data-on')).toBe(true);
    expect(q('#row-b').getAttribute('aria-expanded')).toBe('true');
    expect(q('aside').textContent).toContain('Corps');
    expect(document.activeElement).toBe(q('#list-detail-title'));
    await click(q('#row-a'));
    expect(host().openId()).toBe('a');
  });

  it('précédente et suivante, désactivées aux bouts, gardent le focus (US2-2)', async () => {
    await click(q('#row-a'));
    expect(button('Ligne précédente').getAttribute('aria-disabled')).toBe('true');
    button('Ligne suivante').focus();
    await click(button('Ligne suivante'));
    expect(host().openId()).toBe('b');
    expect(button('Ligne suivante').getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(button('Ligne suivante'));
    await click(button('Ligne suivante'));
    expect(host().openId()).toBe('b');
  });

  it('fermer par le bouton ou par Échap rend le focus à la ligne (US2-3)', async () => {
    await click(q('#row-a'));
    await click(button('Fermer le détail'));
    expect(document.activeElement).toBe(q('#row-a'));
    await click(q('#row-b'));
    await press(q('#list-detail-title'), 'Escape');
    expect(host().openId()).toBeNull();
    expect(document.activeElement).toBe(q('#row-b'));
  });

  it('Échap ferme d’abord le menu d’export, puis la fiche ; un dialogue garde la priorité', async () => {
    await click(q('#row-a'));
    await click(q('[data-list-export]'));
    await press(q('[data-list-export]'), 'Escape');
    expect(host().openId()).toBe('a');
    const dialog = document.createElement('dialog');
    q('#body').appendChild(dialog);
    await press(dialog, 'Escape');
    expect(host().openId()).toBe('a');
    await press(q('[data-list-export]'), 'Escape');
    expect(host().openId()).toBeNull();
  });

  it('fiche fermée par une action dont la ligne disparaît : le focus revient au tableau', async () => {
    await click(q('#row-a'));
    host().rows.update((rows) => rows.slice(1));
    host().openId.set(null);
    await settle();
    expect(document.activeElement).toBe(q('section'));
  });

  it('la sélection remplace recherche et filtres par la barre d’actions (US3-1)', async () => {
    await click(q('tr[data-row="a"] input'));
    expect(q('[data-list-selection]').textContent).toContain('1 ligne sélectionnée');
    expect(host().openId()).toBeNull();
    expect(q('input[type=search]')).toBeNull();
    expect(q<HTMLInputElement>('thead input').indeterminate).toBe(true);
    await click(button('Valider'));
    expect(host().events).toContainEqual(['action', 'validate']);
    await click(button('Annuler la sélection'));
    expect(host().selected().size).toBe(0);
    expect(document.activeElement).toBe(q('thead input'));
  });

  it('« Sélectionner les 52 » quand toute la page est cochée (US3-2)', async () => {
    await click(q('tr[data-row="a"] input'));
    expect(button('Sélectionner les 52')).toBeUndefined();
    await click(q('thead input'));
    expect(q('[data-list-selection]').textContent).toContain('2 lignes sélectionnées');
    await click(button('Sélectionner les 52'));
    expect(host().events).toContainEqual(['selectAll']);
    await click(q('thead input'));
    expect(host().selected().size).toBe(0);
  });

  it('liste courte : la carte s’ajuste au contenu', async () => {
    expect(q('section').classList).not.toContain('self-start');
    // Un onglet ou un filtre court garde la pleine hauteur (BO-PC-Caisse).
    host().total.set(2);
    await settle();
    expect(q('section').classList).not.toContain('self-start');
    host().tabs.update((tabs) => tabs.map((t) => ({ ...t, count: 2 })));
    await settle();
    expect(q('section').classList).toContain('self-start');
  });

  it('est accessible (axe) : liste, sélection, fiche, sans résultat', async () => {
    await verifyAccessibility(root());
    await click(q('tr[data-row="a"] input'));
    await click(q('#row-b'));
    await verifyAccessibility(root());
    host().rows.set([]);
    host().total.set(0);
    host().tab.set('PENDING');
    host().selected.set(new Set());
    await settle();
    await verifyAccessibility(root());
  });

  it('déplace une ligne aux flèches de sa poignée et l’annonce (SPEC 033)', async () => {
    expect(q('#move-a')).toBeNull();
    host().movable.set(true);
    await settle();
    const handle = q<HTMLButtonElement>('#move-a');
    expect(handle.getAttribute('aria-label')).toBe('Déplacer Cahiers, flèches haut et bas');
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle();
    expect(host().events).toContainEqual(['moved', { id: 'a', target: 'b', after: true }]);
    expect(root().textContent).toContain('« Cahiers » déplacé en position 2 sur 52.');
    await verifyAccessibility(root());
  });

  it('en-tête personnalisé d’une colonne et ligne courante sans panneau (SPEC 036)', async () => {
    const fixture = TestBed.createComponent(HeadHost);
    await fixture.whenStable();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('thead')!.textContent).toContain('S O');
    expect(root.querySelector('thead')!.textContent).not.toContain('Libellé caché');
    const row = root.querySelector('#row-b')!;
    expect(row.getAttribute('aria-current')).toBe('true');
    expect(row.hasAttribute('aria-expanded')).toBe(false);
    await verifyAccessibility(root);
  }, 20_000);

  it('par défaut, la fiche passe au-dessus du tableau sous 1180 px (SPEC 011.2)', async () => {
    host().openId.set('a');
    await settle();
    expect(q('aside').className).toContain('max-[1180px]:absolute');
  });
});
