import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { UndoToast } from '../../shared/undo-toast';
import { checkListContract } from '../../testing/list-contract';
import { verifyAccessibility } from '../../testing/axe';
import { CashJournalDesktop, skippedText } from './cash-journal-desktop';
import { CashListState, journalFilter } from './cash-list-state';
import { BulkPreview, TransactionPage } from './cash.models';
import { CATEGORIES, detail, overview, page, wait } from './cash.testing';

const URL = '/api/admin/cashbook/transactions';
const NOTHING = { notPending: 0, countGap: 0, own: 0, negativeBalance: 0, changed: 0 };

const QUERY = {
  tab: 'ALL',
  q: '',
  filters: {},
  sort: 'DATE',
  direction: 'desc' as const,
  page: 0,
  size: 50 as const,
};

describe('CashJournalDesktop (SPEC 011.2)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<CashJournalDesktop>;

  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;
  const button = (name: string) =>
    [...root().querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent!).trim() === name,
    )!;
  const click = async (element: HTMLElement) => {
    element.click();
    await wait(fixture);
  };
  const list = () => http.expectOne((r) => r.url === URL);
  const answer = async (request: TestRequest, body: object | Blob) => {
    request.flush(body);
    await wait(fixture);
  };
  /** Le bloc « Affecté à » de la fiche lit ses propres données. */
  const openRow = async (id: string, body = detail({ id })) => {
    await click(q(`#row-${id}`));
    await answer(http.expectOne(`${URL}/${id}`), body);
    http.match((r) => r.url !== URL && !r.url.startsWith(URL)).forEach((r) => r.flush([]));
    await wait(fixture);
  };

  async function open(role: Role = 'ADMIN', journal: TransactionPage = page()) {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        CashListState,
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Membre essai',
      initials: 'ME',
      role,
      hasPassword: true,
    });
    fixture = TestBed.createComponent(CashJournalDesktop);
    document.body.appendChild(root());
    fixture.componentRef.setInput('overview', overview());
    fixture.componentRef.setInput('categories', CATEGORIES);
    fixture.detectChanges();
    await wait(fixture);
    const first = list();
    await answer(first, journal);
    return first.request.params;
  }

  afterEach(() => {
    http
      .match('/api/admin/cashbook/accounts')
      .filter((r) => !r.cancelled)
      .forEach((r) => r.flush(overview()));
    root().remove();
    vi.restoreAllMocks();
  });

  it('respecte le modèle commun des listes (SC-001)', async () => {
    await open();
    checkListContract(root(), {
      tabs: ['Toutes', 'À valider', 'Recettes', 'Dépenses', 'Transferts'],
      columns: ['Date', 'Libellé', 'Catégorie', 'Compte', 'Montant (MRU)', 'Statut', 'Reçu'],
      filters: ['Période', 'Compte', 'Catégorie', 'Statut'],
    });
  });

  it('la plus récente en premier, sans période par défaut (US1)', async () => {
    const params = await open();
    expect(params.get('sort')).toBe('DATE,desc');
    expect(params.get('page')).toBe('0');
    expect(params.has('from')).toBe(false);
    expect(params.has('tab')).toBe(false);
    expect(q('thead th[aria-sort="descending"]').textContent).toContain('Date');
    const statuses = [...q('#list-filter-status').querySelectorAll('option')].map((o) =>
      o.textContent!.trim(),
    );
    expect(statuses).toEqual([
      'Statut',
      'À valider',
      'Enregistrée',
      'Validée',
      'Rejetée',
      'Annulée',
      'Date à confirmer',
    ]);
  });

  it('indicateurs : disponible, solde du mois, comptes (FR-012)', async () => {
    await open(
      'ADMIN',
      page({ incomeTotal: 90000, expenseTotal: 1, monthIncome: 62500, monthExpense: 28900 }),
    );
    const strip = q('#cash-strip').textContent!.replace(/\s+/g, '');
    expect(strip).toContain('130950');
    expect(strip).toContain('Soldedumois+33600MRU');
    expect(strip).toContain('Espèces18400');
    const period = q<HTMLSelectElement>('#list-filter-period');
    period.value = 'MONTH';
    period.dispatchEvent(new Event('change'));
    await wait(fixture);
    const request = list();
    expect(request.request.params.has('from')).toBe(true);
    await answer(request, page());
    expect(q('#cash-strip').textContent).toContain('Solde du mois');
    period.value = 'FISCAL_YEAR';
    period.dispatchEvent(new Event('change'));
    await wait(fixture);
    await answer(list(), page({ incomeTotal: 500, monthIncome: 1 }));
    expect(q('#cash-strip').textContent!.replace(/\s+/g, '')).toContain('Soldedelapériode+500MRU');
  });

  it('fiche : mêmes décisions, message dans la liste, fermée quand la ligne quitte l’onglet', async () => {
    await open();
    await click(q('#list-tab-PENDING'));
    await answer(list(), page({ items: [page().items[0]], total: 1 }));
    await openRow('t1');
    expect(q('#list-detail-title').textContent).toContain('Cahiers et stylos');
    expect(q('aside').textContent).toContain('OP-2026-0007');
    await click(q('#transaction-validate'));
    await answer(http.expectOne(`${URL}/t1/validate`), detail({ status: 'VALIDATED' }));
    expect(TestBed.inject(UndoToast).message()).toBe('Dépense validée.');
    await answer(list(), page({ items: [], total: 0 }));
    await answer(
      http.expectOne((r) => r.url === `${URL}/ids`),
      { ids: [] },
    );
    expect(root().querySelector('aside')).toBeNull();
    expect(document.activeElement).toBe(q('ui-data-list section'));
  });

  it('le trésorier sélectionne et exporte, mais ne valide pas (FR-009)', async () => {
    await open('TREASURER');
    await click(q('tr[data-row="t1"] input'));
    expect(button('Valider')).toBeUndefined();
    expect(q('[data-list-export]')).toBeTruthy();
  });

  /** Sélectionne tout, valide, et répond à l'aperçu puis à la validation. */
  async function validateSelection(preview: BulkPreview, result: object) {
    await click(q('thead input'));
    await click(button('Valider'));
    const first = http.expectOne(`${URL}/bulk-validation/preview`);
    expect(first.request.body).toEqual({ filter: {}, ids: ['t1', 't2'] });
    await answer(first, preview);
    const call = http.expectOne(`${URL}/bulk-validation`);
    expect(call.request.body.items).toEqual(preview.items);
    await answer(call, result);
  }

  it('valider la sélection part aussitôt, avec le résultat et « Annuler » (SPEC 011.3, US3)', async () => {
    await open();
    const toast = TestBed.inject(UndoToast);
    await validateSelection(
      {
        items: [
          { id: 't1', version: 0 },
          { id: 't3', version: 2 },
        ],
        total: 20500,
        skipped: { ...NOTHING, notPending: 1, own: 1 },
      },
      {
        validated: 1,
        skipped: { ...NOTHING, negativeBalance: 1 },
        items: [{ id: 't1', version: 1 }],
      },
    );
    expect(root().querySelector('dialog')).toBeNull();
    expect(toast.message()).toBe(
      '1 dépense validée. Restent à valider : 1 saisie par vous, 1 qui rendrait le solde du compte négatif.',
    );
    await answer(list(), { ...page(), items: [], total: 0 });
    expect(root().querySelector('[data-list-selection]')).toBeNull();
    // « Valider » a disparu ; la carte garde le focus même si la liste se vide.
    expect(document.activeElement).toBe(q('ui-data-list > section'));

    toast.runUndo();
    await wait(fixture);
    const undo = http.expectOne(`${URL}/t1/undo-validation`);
    expect(undo.request.body).toEqual({ version: 1 });
    await answer(undo, detail({ id: 't1' }));
    expect(toast.message()).toBe('Validation annulée.');
    await answer(list(), page());
  });

  it('annuler une validation groupée les annule toutes ; un refus est dit et la liste relue', async () => {
    await open();
    const toast = TestBed.inject(UndoToast);
    const items = [
      { id: 't1', version: 1 },
      { id: 't2', version: 1 },
    ];
    await validateSelection(
      {
        items: [
          { id: 't1', version: 0 },
          { id: 't2', version: 0 },
        ],
        total: 20500,
        skipped: NOTHING,
      },
      { validated: 2, skipped: NOTHING, items },
    );
    await answer(list(), page());
    toast.runUndo();
    await wait(fixture);
    const undo = http.expectOne(`${URL}/bulk-validation/undo`);
    expect(undo.request.body).toEqual({ items });
    undo.flush({ detail: 'Délai dépassé.' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    expect(toast.message()).not.toBe('Validation annulée.');
    expect(toast.undoable()).toBe(false);
    await answer(list(), page());
  });

  it('aucune dépense concernée : un message, rien ne change (US3-5)', async () => {
    await open();
    await click(q('tr[data-row="t2"] input'));
    await click(button('Valider'));
    await answer(http.expectOne(`${URL}/bulk-validation/preview`), {
      items: [],
      total: 0,
      skipped: { ...NOTHING, notPending: 1 },
    });
    expect(q('#list-notice').textContent).toContain('Aucune dépense à valider dans la sélection.');
    http.expectNone(`${URL}/bulk-validation`);
    expect(q('[data-list-selection]')).toBeTruthy();
  });

  it('un refus de la validation groupée s’affiche et garde la sélection', async () => {
    await open();
    await click(q('tr[data-row="t1"] input'));
    await click(button('Valider'));
    await answer(http.expectOne(`${URL}/bulk-validation/preview`), {
      items: [{ id: 't1', version: 0 }],
      total: 8500,
      skipped: NOTHING,
    });
    http
      .expectOne(`${URL}/bulk-validation`)
      .flush({ detail: 'Rien n’a été validé.' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    expect(q('#list-failure').textContent).toContain('Rien n’a été validé.');
    expect(q('[data-list-selection]')).toBeTruthy();
  });

  it('exporte le résultat filtré, puis la sélection, dans l’ordre de la liste (US4)', async () => {
    await open();
    const saved: string[] = [];
    vi.stubGlobal('URL', Object.assign(window.URL, { createObjectURL: () => 'blob:x' }));
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    await click(q('[data-list-export]'));
    await click(button('Excel (.xlsx)'));
    const all = http.expectOne(`${URL}/export.xlsx`);
    expect(all.request.body).toEqual({ filter: {}, sort: 'DATE,desc', ids: null });
    await answer(all, new Blob(['x']));
    await click(q('tr[data-row="t2"] input'));
    await click(q('[data-list-export]'));
    await click(button('PDF à imprimer'));
    const some = http.expectOne(`${URL}/export.pdf`);
    expect(some.request.body.ids).toEqual(['t2']);
    await answer(some, new Blob(['x']));
    expect(saved[0]).toMatch(/^caisse-\d{4}-\d\d-\d\d\.xlsx$/);
    expect(saved[1]).toMatch(/\.pdf$/);
    expect(q('[data-list-selection]')).toBeTruthy();
  });

  it('un export refusé dit pourquoi', async () => {
    await open();
    await click(q('[data-list-export]'));
    await click(button('Excel (.xlsx)'));
    http.expectOne(`${URL}/export.xlsx`).flush(new Blob(['{"detail":"Filtrez la liste."}']), {
      status: 422,
      statusText: 'Unprocessable',
    });
    await vi.waitFor(async () => {
      await wait(fixture);
      expect(q('#list-failure').textContent).toContain('Filtrez la liste.');
    });
  });

  it('phrase des dépenses écartées', () => {
    expect(skippedText({ ...NOTHING, notPending: 4 })).toBe('');
    expect(
      skippedText({ notPending: 0, countGap: 1, own: 2, negativeBalance: 2, changed: 1 }),
    ).toBe(
      'Restent à valider : 1 écart de caisse, à décider seul, 2 saisies par vous, 2 qui rendraient le solde du compte négatif, 1 modifiée entre-temps.',
    );
  });

  it('un motif commencé est protégé avant de changer de ligne (SPEC 011.3, US1)', async () => {
    await open();
    await openRow('t1');
    await click(q('#transaction-reject'));
    const reason = q<HTMLTextAreaElement>('#decision-reason');
    reason.value = 'Pièce illisible';
    reason.dispatchEvent(new Event('input'));
    await wait(fixture);

    await click(q('#row-t2'));
    expect(q('#unsaved-warning').textContent).toContain(
      'Des modifications ne sont pas enregistrées.',
    );
    http.expectNone(`${URL}/t2`);
    await click(q('#unsaved-stay'));
    expect(q<HTMLTextAreaElement>('#decision-reason').value).toBe('Pièce illisible');

    await click(q('#row-t2'));
    await click(q('#unsaved-discard'));
    await answer(http.expectOne(`${URL}/t2`), detail({ id: 't2' }));
    http.match((r) => !r.url.startsWith(URL)).forEach((r) => r.flush([]));
    expect(root().querySelector('#unsaved-warning')).toBeNull();
  });

  it('est accessible (axe), fiche fermée puis ouverte', async () => {
    await open();
    await verifyAccessibility(root());
    await openRow('t1');
    await verifyAccessibility(root());
  });

  it('signale les versements à date à confirmer dans la colonne Statut (SPEC 038, US5-1)', async () => {
    const journal = page();
    journal.items[1] = { ...journal.items[1], type: 'INCOME', datePending: true };
    await open('TREASURER', journal);
    expect(root().textContent).toContain('Date à confirmer');
    expect(journalFilter({ ...QUERY, filters: { status: 'DATE_PENDING' } })).toEqual({
      datePending: 'true',
    });
  });
});
