import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../../testing/axe';
import { wait } from '../../cash/cash.testing';
import { annualReport } from '../reports.testing';
import { AnnualPrint } from './annual-print';

describe('AnnualPrint (bilan de l’AG imprimable)', () => {
  async function open(closed: boolean) {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    await TestBed.configureTestingModule({
      imports: [AnnualPrint],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AnnualPrint);
    fixture.componentRef.setInput('year', '2025');
    fixture.detectChanges();
    await wait(fixture);
    http
      .expectOne((r) => r.url === '/api/admin/reports/annual' && r.params.get('year') === '2025')
      .flush(annualReport({ year: 2025, label: '2025-2026', closed }));
    await wait(fixture);
    http.verify();
    return { root: fixture.nativeElement as HTMLElement, print };
  }

  afterEach(() => vi.unstubAllGlobals());

  it('exercice en cours : en-tête, mention provisoire, tableaux, signatures, impression ouverte', async () => {
    const { root, print } = await open(false);
    const text = root.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Club des Jeunes de Dafort (C.J.D.)');
    expect(text).toContain('Bilan de l’exercice 2025-2026');
    expect(root.querySelector('#annual-print-provisional')).not.toBeNull();
    expect(root.querySelectorAll('#annual-print-months tbody tr')).toHaveLength(12);
    expect(root.querySelector('#annual-print-accounts')!.textContent).toContain(
      'Total hors transferts',
    );
    const signatures = root.querySelector('#annual-print-signatures')!.textContent!;
    expect(signatures).toContain('Le trésorier');
    expect(signatures).toContain('Le président');
    expect(print).toHaveBeenCalled();
    await verifyAccessibility(root);
  });

  it('exercice clôturé : pas de mention provisoire', async () => {
    const { root } = await open(true);
    expect(root.querySelector('#annual-print-provisional')).toBeNull();
  });
});
