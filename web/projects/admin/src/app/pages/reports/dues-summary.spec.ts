import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { DuesSummarySection } from './dues-summary';
import { duesSummary } from './reports.testing';

describe('DuesSummarySection (état des cotisations)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<DuesSummarySection>;

  async function open(wide: boolean, amountKnown = true) {
    vi.stubGlobal('innerWidth', wide ? 1440 : 390);
    await TestBed.configureTestingModule({
      imports: [DuesSummarySection],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DuesSummarySection);
    fixture.componentRef.setInput('year', 2025);
    fixture.detectChanges();
    await wait(fixture);
    const call = http.expectOne((r) => r.url === '/api/admin/reports/dues');
    expect(call.request.params.get('year')).toBe('2025');
    call.flush(duesSummary({ amountKnown }));
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const text = (selector: string) =>
    root().querySelector(selector)!.textContent!.replace(/\s+/g, ' ').trim();

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('téléphone (390 px) : compteurs par statut, totaux, accès au suivi nominatif', async () => {
    await open(false);
    expect(text('[data-status="UP_TO_DATE"]')).toMatch(/À jour\s*3/);
    expect(text('[data-status="LATE"]')).toMatch(/En retard\s*1/);
    expect(text('#reports-dues-collected')).toBe('1 800 MRU');
    expect(text('#reports-dues-members')).toBe('4');
    expect(root().querySelector('#reports-dues-detail')!.getAttribute('href')).toBe('/dues');
    expect(root().querySelector('#reports-dues-export')).toBeNull();
    await verifyAccessibility(root());
  });

  it('ordinateur (1440 px) : « Version publique » retire le suivi nominatif, propose CSV et impression', async () => {
    await open(true);
    const toggle = root().querySelector<HTMLInputElement>('#reports-dues-public')!;
    toggle.checked = true;
    toggle.dispatchEvent(new Event('change'));
    await wait(fixture);
    expect(root().querySelector('#reports-dues-detail')).toBeNull();
    expect(root().querySelector('#reports-dues-export')!.getAttribute('href')).toBe(
      '/api/admin/reports/dues/export.csv?year=2025',
    );
    expect(root().querySelector('#reports-dues-print')!.getAttribute('href')).toBe(
      '/reports/dues/print?year=2025',
    );
    await verifyAccessibility(root());
  });

  it('montant non fixé : totaux attendus « [À CONFIRMER] »', async () => {
    await open(false, false);
    expect(text('#reports-dues-expected')).toBe('[À CONFIRMER]');
  });
});
