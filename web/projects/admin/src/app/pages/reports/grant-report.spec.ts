import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { GrantReport } from './grant-report';
import { grantReport } from './reports.testing';

describe('GrantReport (rapport bailleur)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<GrantReport>;

  async function open(wide: boolean, overrun = 0) {
    vi.stubGlobal('matchMedia', () => ({
      matches: wide,
      media: '(min-width: 64rem)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [GrantReport],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(GrantReport);
    fixture.componentRef.setInput('id', 'g1');
    fixture.detectChanges();
    await wait(fixture);
    const data = grantReport();
    data.grant.overrun = overrun;
    http.expectOne('/api/admin/grants/g1/report').flush(data);
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const text = () => root().textContent!.replace(/\s+/g, ' ');

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('téléphone (390 px) : en-tête chiffré, opérations en cartes, annulée signalée, export et impression', async () => {
    await open(false);
    expect(root().querySelector('h1')!.textContent).toContain('AJDD');
    expect(root().querySelector('#grant-report-meta')!.textContent).toContain('convention CONV-01');
    expect(
      root().querySelector('#grant-report-remaining')!.textContent!.replace(/\s+/g, ' '),
    ).toContain('170 000');
    expect(root().querySelector('table')).toBeNull();
    expect(root().querySelectorAll('li[data-line]')).toHaveLength(3);
    expect(root().querySelector('[data-line="t3"]')!.textContent).toContain('Annulée');
    expect(text()).toContain('justificatif J-1A2B3C4D');
    expect(root().querySelector('#grant-report-export')!.getAttribute('href')).toBe(
      '/api/admin/grants/g1/report/export.csv',
    );
    expect(root().querySelector('#grant-report-print')!.getAttribute('href')).toBe(
      '/reports/grants/g1/print',
    );
    expect(root().querySelector('#grant-report-overrun')).toBeNull();
    await verifyAccessibility(root());
  });

  it('ordinateur (1440 px) : tableau des opérations, catégories et dépassement', async () => {
    await open(true, 5000);
    const rows = root().querySelectorAll('tbody tr');
    expect(rows).toHaveLength(3);
    expect(rows[1].textContent).toContain('J-1A2B3C4D');
    expect(rows[2].querySelector('.line-through')).not.toBeNull();
    expect(text()).toContain('Cours et fournitures');
    expect(
      root().querySelector('#grant-report-overrun')!.textContent!.replace(/\s+/g, ' '),
    ).toContain('Dépassement de 5 000 MRU');
    await verifyAccessibility(root());
  });
});
