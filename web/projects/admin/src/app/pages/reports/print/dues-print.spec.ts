import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../../testing/axe';
import { wait } from '../../cash/cash.testing';
import { duesSummary } from '../reports.testing';
import { DuesPrint } from './dues-print';

describe('DuesPrint (version publique imprimable)', () => {
  it('rend compteurs et totaux sans aucun nom et ouvre l’impression', async () => {
    await TestBed.configureTestingModule({
      imports: [DuesPrint],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(DuesPrint);
    fixture.componentRef.setInput('year', '2025');
    fixture.detectChanges();
    await wait(fixture);
    http
      .expectOne((r) => r.url === '/api/admin/reports/dues' && r.params.get('year') === '2025')
      .flush(duesSummary());
    await wait(fixture);
    const root = fixture.nativeElement as HTMLElement;
    const text = root.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('État des cotisations · exercice 2025-2026');
    expect(text).toMatch(/En retard\s*1/);
    expect(root.querySelector('#dues-print-totals')!.textContent!.replace(/\s+/g, ' ')).toContain(
      '1 800 MRU',
    );
    const print = vi.fn();
    vi.stubGlobal('print', print);
    root.querySelector<HTMLButtonElement>('#dues-print-button')!.click();
    expect(print).toHaveBeenCalled();
    vi.unstubAllGlobals();
    await verifyAccessibility(root);
    http.verify();
  });
});
