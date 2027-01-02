import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { ReportsPage } from './reports-page';
import { AnnualReport, Grant } from './reports.models';
import { GRANT, YEARS, annualReport, duesSummary, grant } from './reports.testing';

describe('ReportsPage (bilan de l’exercice)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ReportsPage>;

  function screen(wide: boolean) {
    vi.stubGlobal('matchMedia', () => ({
      matches: wide,
      media: '(min-width: 64rem)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  }

  async function open(
    wide: boolean,
    data: AnnualReport = annualReport({ year: 2026, label: '2026-2027', closed: false }),
    grants: Grant[] = [
      GRANT,
      grant({
        id: 'g2',
        funder: 'UDDS',
        spent: 120000,
        spentShare: 120,
        remaining: -20000,
        overrun: 20000,
      }),
    ],
  ) {
    screen(wide);
    await TestBed.configureTestingModule({
      imports: [ReportsPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Trésorier essai',
      initials: 'TE',
      role: 'TREASURER',
      hasPassword: true,
    });
    fixture = TestBed.createComponent(ReportsPage);
    fixture.detectChanges();
    http.expectOne('/api/admin/reports/years').flush(YEARS);
    http.expectOne((r) => r.url === '/api/admin/grants').flush(grants);
    await wait(fixture);
    http
      .expectOne((r) => r.url === '/api/admin/reports/annual' && r.params.get('year') === '2026')
      .flush(data);
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  async function tab(id: string) {
    root().querySelector<HTMLButtonElement>(`#reports-tab-${id}`)!.click();
    await wait(fixture);
  }
  const text = (selector: string) =>
    root().querySelector(selector)!.textContent!.replace(/\s+/g, ' ').trim();

  afterEach(() => {
    // Bloc « État des cotisations » : testé à part (dues-summary.spec.ts).
    http.match((r) => r.url === '/api/admin/reports/dues').forEach((r) => r.flush(duesSummary()));
    // Carte « Transparence sur le site » : testée à part (transparency-card.spec.ts).
    http.match((r) => r.url === '/api/admin/transparency').forEach((r) => r.flush([]));
    http.verify();
    vi.unstubAllGlobals();
  });

  it('téléphone : « Subventions » avec « + Ajouter », « Rapport », barre et ligne chiffrée (SPEC 015.3, US3)', async () => {
    await open(false);
    const card = root().querySelector('[data-grant="g1"]')!;
    expect(card.textContent!.replace(/\s+/g, ' ')).toContain(
      'Reçu 150 000 · dépensé 138 200 (92 %) · reste 11 800',
    );
    expect(card.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(
      '92 % du montant reçu dépensé',
    );
    expect(root().querySelector('[data-grant="g2"]')!.textContent!.replace(/\s+/g, ' ')).toContain(
      'Dépassement de 20 000 MRU',
    );
    expect(text('#reports-grant-new')).toBe('+ Ajouter');
    // Planche BO-Mobile-Rapports : un seul lien par ligne ; « Modifier » est sur la fiche (SPEC 015.1, US1-4).
    expect([...card.querySelectorAll('a')].map((a) => a.textContent!.trim())).toEqual([
      'Rapport AJDD',
    ]);
    // La SPEC 015.1 demande le statut dans la liste.
    expect(card.querySelector('ui-badge')).not.toBeNull();
    expect(root().querySelector('#reports-grant-new')!.getAttribute('href')).toBe(
      '/reports/grants/new',
    );
  });

  it('téléphone : les trois sections, soldes compris, sans liste d’ordinateur (SPEC 015.3, FR-005)', async () => {
    await open(false);
    const titles = [...root().querySelectorAll('h2')].map((h) => h.textContent!.trim());
    expect(titles).toEqual(
      expect.arrayContaining([
        'Recettes par catégorie',
        'Dépenses par catégorie',
        'Subventions',
        'Soldes par compte',
      ]),
    );
    expect(root().querySelector('ui-data-list')).toBeNull();
  });

  it('statut de chaque subvention : Accordée, En cours, Clôturée (SPEC 015.1, FR-004)', async () => {
    await open(false, undefined, [
      grant({ id: 'g1', status: 'GRANTED' }),
      grant({ id: 'g2', status: 'ONGOING' }),
      grant({ id: 'g3', status: 'CLOSED' }),
    ]);
    const status = (id: string) => text(`[data-grant="${id}"] ui-badge`);
    expect(status('g1')).toBe('Accordée');
    expect(status('g2')).toBe('En cours');
    expect(status('g3')).toBe('Clôturée');
    await verifyAccessibility(root());
  });

  it('ordinateur : en-tête de la planche, deux exports dans la colonne de droite', async () => {
    await open(true);
    expect(text('h1')).toBe('Rapports');
    expect(text('header p')).toBe('Bilans, subventions et transparence · exercice en cours');
    expect(root().querySelector('#reports-header-journal')).toBeNull();
    expect(root().querySelector('#reports-header-ag')!.getAttribute('href')).toBe(
      '/reports/print/annual?year=2026',
    );
    const exports = [...root().querySelectorAll('aside bo-exports-card a')];
    expect(exports.map((a) => a.textContent!.trim())).toEqual([
      'Journal (Excel)',
      'Cotisations (Excel)',
    ]);
    expect(exports[0].getAttribute('href')).toContain('from=2026-09-01&to=2027-08-31');
  });

  it('ordinateur : quatre onglets, parcourus aux flèches (SPEC 015.4)', async () => {
    await open(true);
    const tabs = () => [...root().querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    expect(tabs().map((t) => t.textContent!.trim())).toEqual([
      'Synthèse',
      'Catégories',
      'Subventions',
      'Soldes par compte',
    ]);
    expect(root().querySelector('#reports-grants-title')).toBeNull();
    tabs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await wait(fixture);
    expect(tabs()[1].getAttribute('aria-selected')).toBe('true');
    expect(root().querySelector('#reports-export-annual')).not.toBeNull();
    expect(root().querySelector('#reports-monthly-title')).toBeNull();
    await verifyAccessibility(root());
  });

  it('exports au téléphone : liste en bas de page, pas dans la colonne de droite', async () => {
    await open(false);
    expect(root().querySelector('aside bo-exports-card')).toBeNull();
    expect(root().querySelector('bo-exports-card')).not.toBeNull();
  });

  it('sans subvention en cours, le dit', async () => {
    await open(false, undefined, []);
    expect(root().textContent).toContain('Aucune subvention en cours.');
  });

  it('téléphone (390 px) : quatre chiffres, mention provisoire, soldes en cartes', async () => {
    await open(false);
    expect(text('#reports-income')).toContain('40 000');
    expect(text('#reports-result')).toContain('+28 000');
    expect(text('#reports-available')).toContain('Au 31 août 2026');
    expect(root().querySelector('#reports-provisional')).not.toBeNull();
    expect(text('#reports-pending')).toContain('(1 sur cet exercice)');
    expect(root().querySelector('table:not(ui-month-bars table)')).toBeNull();
    expect(text('#reports-total')).toContain('30 000');
    expect(root().querySelectorAll('ui-month-bars g[role="img"]')).toHaveLength(12);
    await verifyAccessibility(root());
  });

  const column = (selector: string) =>
    [...root().querySelectorAll(selector)].map((e) => e.textContent!.replace(/\s+/g, ' ').trim());
  const headers = () => column('ui-data-list th[scope="col"]').filter(Boolean);
  const click = async (selector: string) => {
    root().querySelector<HTMLElement>(selector)!.click();
    await wait(fixture);
  };

  it('catégories : colonnes, vues avec leur nombre, somme des dépenses égale à l’en-tête (US1-1, SC-001)', async () => {
    await open(true);
    await tab('categories');
    expect(headers()).toEqual(['Catégorie', 'Type', 'Montant (MRU)', 'Part du total']);
    expect(column('ui-data-list [role="tab"]')).toEqual(['Toutes 3', 'Recettes 1', 'Dépenses 2']);
    await click('#list-tab-EXPENSE');
    const sum = column('ui-data-list tbody tr td:nth-child(4)')
      .map((t) => Number(t.replace(/\s/g, '')))
      .reduce((a, b) => a + b, 0);
    expect(sum).toBe(12000);
    expect(text('#reports-expense')).toContain('12 000');
    await click('#row-EXPENSE\\:Transport');
    expect(text('#list-detail-title')).toBe('Transport');
    expect(text('[uiListDetail] dl')).toBe('Part du total25 %Exercice2026-2027');
    // Rien d'autre qu'une subvention n'a de détail ni de rapport.
    expect(root().querySelector('#reports-grant-pdf')).toBeNull();
    await verifyAccessibility(root());
  });

  it('subventions : colonnes, « Ajouter », « Soldée », fiche avec détail et rapport (US1-2, US1-4, US1-5)', async () => {
    await open(true);
    await tab('grants');
    http
      .expectOne((r) => r.url === '/api/admin/grants' && r.params.get('status') === 'ALL')
      .flush([
        GRANT,
        grant({ id: 'g2', funder: 'UDDS', received: 100000, spent: 100000, remaining: 0 }),
        grant({ id: 'g3', funder: 'UJDG', status: 'CLOSED' }),
      ]);
    await wait(fixture);
    expect(headers()).toEqual([
      'Financeur',
      'Projet',
      'Reçu (MRU)',
      'Dépensé (MRU)',
      'Reste (MRU)',
      'Statut',
    ]);
    // Clôturée : seulement quand le filtre la demande (SPEC 015.1, FR-004).
    expect(column('ui-data-list tbody th')).toEqual(['AJDD', 'UDDS']);
    expect(column('ui-data-list ui-badge')).toEqual(['En cours', 'Soldée']);
    expect(column('#list-filter-status option')).toEqual([
      'Statut',
      'En cours',
      'Soldée',
      'Clôturée',
    ]);
    expect(root().querySelector('#reports-grant-new')!.getAttribute('href')).toBe(
      '/reports/grants/new',
    );
    const filter = root().querySelector<HTMLSelectElement>('#list-filter-status')!;
    filter.value = 'CLOSED';
    filter.dispatchEvent(new Event('change'));
    await wait(fixture);
    expect(column('ui-data-list tbody th')).toEqual(['UJDG']);
    filter.value = '';
    filter.dispatchEvent(new Event('change'));
    await wait(fixture);
    await click('#row-g1');
    expect(text('#list-detail-title')).toBe('AJDD');
    expect(text('[uiListDetail] dl')).toContain('Dépensé138 200 MRU (92 %)');
    expect(root().querySelector('#reports-grant-open')!.getAttribute('href')).toBe(
      '/reports/grants/g1',
    );
    expect(text('#reports-grant-pdf')).toBe('Rapport (PDF)');
    await verifyAccessibility(root());
  });

  it('fiche : dépensé au-delà du reçu et au-delà de l’accordé, deux messages distincts (SPEC 015.1, US3-3)', async () => {
    await open(true);
    await tab('grants');
    http
      .expectOne((r) => r.url === '/api/admin/grants' && r.params.get('status') === 'ALL')
      .flush([
        grant({ id: 'avance', received: 100, spent: 160, remaining: -60, receivedOverrun: 60 }),
        grant({ id: 'depasse', funder: 'UDDS', overrun: 40 }),
      ]);
    await wait(fixture);
    await click('#row-avance');
    expect(text('#reports-grant-received-overrun')).toBe(
      'Les dépenses dépassent le montant reçu de 60 MRU : le club avance cette somme.',
    );
    expect(root().querySelector('#reports-grant-overrun')).toBeNull();
    expect(text('[uiListDetail] dl')).toContain('Reste− 60 MRU');
    await click('#row-depasse');
    expect(text('#reports-grant-overrun')).toContain('le montant accordé de 40 MRU');
    expect(root().querySelector('#reports-grant-received-overrun')).toBeNull();
  });

  it('export d’une sélection : les seules lignes cochées (US2-1)', async () => {
    const createObjectURL = vi.fn(() => 'blob:x');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    await open(true);
    await tab('categories');
    await click('input[aria-label="Sélectionner Transport"]');
    const action = [...root().querySelectorAll<HTMLButtonElement>('[data-list-selection] button')];
    action.find((b) => b.textContent!.includes('Exporter la sélection'))!.click();
    await wait(fixture);
    const request = http.expectOne((r) => r.url === '/api/admin/reports/categories/export.xlsx');
    expect(request.request.body).toEqual({ ids: ['EXPENSE:Transport'] });
    request.flush(new Blob(['PK']));
    await wait(fixture);
    expect(createObjectURL).toHaveBeenCalled();
  });

  it('les trois tableaux gardent toutes leurs colonnes ; « (désactivé) » ne s’abrège pas (planche)', async () => {
    await open(
      true,
      annualReport({
        accounts: [
          {
            name: 'Ancienne caisse au nom très long',
            opening: 0,
            inflow: 0,
            outflow: 0,
            closing: 0,
            active: false,
          },
        ],
      }),
    );
    await tab('accounts');
    const headers = [...root().querySelectorAll('ui-data-list thead th')];
    expect(headers).toHaveLength(6);
    expect(headers.filter((th) => th.className.includes(':hidden'))).toEqual([]);
    expect(text('ui-data-list tbody th .shrink-0')).toBe('(désactivé)');
    // Fiche à côté jusqu'à 1000 px, comme la planche.
    await click('[id^="row-Ancienne"]');
    expect(root().querySelector('ui-data-list aside')!.className).toContain(
      'max-[1001px]:absolute',
    );
  });

  it('soldes : dates de l’exercice, mention des transferts, fiche du compte (US1-3)', async () => {
    await open(true);
    await tab('accounts');
    expect(headers()).toEqual([
      'Compte',
      'Au 1er sept. 2026',
      'Entrées',
      'Sorties',
      'Au 31 août 2026',
    ]);
    expect(root().textContent).toContain('Transferts entre comptes compris');
    expect(column('ui-data-list tbody th')).toEqual(['Espèces', 'Banque']);
    await click('#row-Banque');
    expect(text('[uiListDetail] dl')).toContain('Entrées5 000');
    expect(text('#list-detail-title')).toBe('Banque');
    expect(root().textContent).toContain('Compte · exercice 2026-2027');
    await verifyAccessibility(root());
  });

  it('export : les lignes filtrées, dans l’ordre de l’écran (US2-1)', async () => {
    const createObjectURL = vi.fn(() => 'blob:x');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    await open(true);
    await tab('categories');
    await click('#list-tab-EXPENSE');
    await click('[data-list-export]');
    [...root().querySelectorAll<HTMLButtonElement>('ui-data-list-export button')]
      .find((b) => b.textContent!.includes('PDF'))!
      .click();
    await wait(fixture);
    const request = http.expectOne(
      (r) =>
        r.url === '/api/admin/reports/categories/export.pdf' && r.params.get('year') === '2026',
    );
    expect(request.request.body).toEqual({
      ids: ['EXPENSE:Cours et fournitures', 'EXPENSE:Transport'],
    });
    request.flush(new Blob(['%PDF']));
    await wait(fixture);
    expect(createObjectURL).toHaveBeenCalled();
  });

  it('change d’exercice ; un exercice clôturé n’est pas provisoire ; un exercice vide le dit', async () => {
    await open(true);
    const select = root().querySelector<HTMLSelectElement>('#reports-year')!;
    expect(select.options[0].textContent).toBe('Exercice 2026-2027');
    select.value = '2025';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await wait(fixture);
    http
      .expectOne((r) => r.url === '/api/admin/reports/annual' && r.params.get('year') === '2025')
      .flush(
        annualReport({
          income: 0,
          expense: 0,
          result: 0,
          available: 0,
          incomeByCategory: [],
          expenseByCategory: [],
          accounts: [],
          transactionCount: 0,
        }),
      );
    await wait(fixture);
    expect(root().querySelector('#reports-provisional')).toBeNull();
    expect(root().querySelector('#reports-empty')).not.toBeNull();
    await tab('categories');
    expect(root().textContent).toContain('Aucune recette ni dépense sur cet exercice.');
  });

  for (const wide of [false, true]) {
    it(`donne le nombre et le montant des versements à date à confirmer (${wide ? 'PC' : 'téléphone'}, SPEC 038)`, async () => {
      await open(
        wide,
        annualReport({ year: 2026, closed: false, pendingDates: { count: 3, amount: 400 } }),
      );
      expect(text('#reports-dates')).toContain('3 versements (400 MRU) à date à confirmer');
    });
  }
});
