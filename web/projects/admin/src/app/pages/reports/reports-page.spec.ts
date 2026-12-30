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

  it('carte « Subventions » : barre, ligne chiffrée, dépassement, liens', async () => {
    await open(true);
    await tab('grants');
    const card = root().querySelector('[data-grant="g1"]')!;
    expect(card.textContent!.replace(/\s+/g, ' ')).toContain(
      'Reçu 150 000 · dépensé 138 200 (92 %) · reste 11 800 MRU',
    );
    expect(card.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(
      '92 % du montant reçu dépensé',
    );
    expect(root().querySelector('[data-grant="g2"]')!.textContent!.replace(/\s+/g, ' ')).toContain(
      'Dépassement de 20 000 MRU',
    );
    expect(root().querySelector('#reports-grant-new')!.getAttribute('href')).toBe(
      '/reports/grants/new',
    );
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

  it('ordinateur (1440 px) : tableau des soldes avec dates de l’exercice et total hors transferts', async () => {
    await open(true);
    await tab('accounts');
    const headers = [
      ...root().querySelectorAll(
        'section[aria-labelledby="reports-accounts-title"] th[scope="col"]',
      ),
    ].map((th) => th.textContent!.trim());
    expect(headers).toEqual([
      'Compte',
      'Au 1er sept. 2026',
      'Entrées',
      'Sorties',
      'Au 31 août 2026',
    ]);
    expect(text('#reports-total')).toContain('40 000');
    expect(text('#reports-available')).toContain('Disponible au 31 août 2026');
    await verifyAccessibility(root());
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
    expect(root().textContent).toContain('Aucune recette sur cet exercice.');
  });
});
