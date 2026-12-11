import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { ExportsCard } from './exports-card';

describe('ExportsCard (exports de l’exercice)', () => {
  it('propose le bilan de l’AG, le bilan CSV, le journal filtré sur l’exercice et les cotisations par membre', async () => {
    await TestBed.configureTestingModule({
      imports: [ExportsCard],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ExportsCard);
    fixture.componentRef.setInput('year', 2025);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const href = (id: string) => root.querySelector(`#${id}`)!.getAttribute('href');
    expect(href('reports-export-ag')).toBe('/reports/print/annual?year=2025');
    expect(href('reports-export-annual')).toBe('/api/admin/reports/annual/export.csv?year=2025');
    expect(href('reports-export-journal')).toBe(
      '/api/admin/cashbook/transactions/export.csv?from=2025-09-01&to=2026-08-31',
    );
    expect(href('reports-export-dues')).toBe('/api/admin/dues/export.csv?fiscalYear=2025');
    expect(root.textContent).toContain('Chaque export est inscrit au journal d’activité.');
    expect(root.querySelector('#reports-export-ag')!.textContent).toContain('PDF signable');
    await verifyAccessibility(root);
  });
});
