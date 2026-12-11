import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { ReportsPage } from './reports-page';
import { AnnualReport } from './reports.models';
import { YEARS, annualReport } from './reports.testing';

describe('ReportsPage (bilan de l’exercice)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ReportsPage>;

  function screen(wide: boolean) {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({
        matches: wide,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });
  }

  async function open(
    wide: boolean,
    data: AnnualReport = annualReport({ year: 2026, label: '2026-2027', closed: false }),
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
    await wait(fixture);
    http
      .expectOne((r) => r.url === '/api/admin/reports/annual' && r.params.get('year') === '2026')
      .flush(data);
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const text = (selector: string) =>
    root().querySelector(selector)!.textContent!.replace(/\s+/g, ' ').trim();

  afterEach(() => http.verify());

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
    expect(select.options[0].textContent).toBe('Exercice 2026-2027 (en cours)');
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
    expect(root().textContent).toContain('Aucune recette sur cet exercice.');
  });
});
