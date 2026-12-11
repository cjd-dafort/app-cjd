import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../../testing/axe';
import { wait } from '../../cash/cash.testing';
import { grantReport } from '../reports.testing';
import { GrantPrint } from './grant-print';

describe('GrantPrint (version imprimable)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<GrantPrint>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GrantPrint],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(GrantPrint);
    fixture.componentRef.setInput('id', 'g1');
    fixture.detectChanges();
    await wait(fixture);
    const data = grantReport();
    data.grant.remaining = -7000;
    http.expectOne('/api/admin/grants/g1/report').flush(data);
    await wait(fixture);
  });

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;

  it('rend le rapport, les justificatifs référencés et ouvre l’impression', async () => {
    const text = root().textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Rapport de subvention · AJDD');
    expect(
      root().querySelector('#grant-print-figures')!.textContent!.replace(/\s+/g, ' '),
    ).toContain('−7 000 MRU');
    expect(root().querySelectorAll('tbody tr')).toHaveLength(3);
    expect(text).toContain('Annulée (non comptée)');
    const receipts = root().querySelectorAll('#grant-print-receipt-list li');
    expect(receipts).toHaveLength(2);
    expect(receipts[0].textContent).toContain('J-1A2B3C4D');
    const print = vi.fn();
    vi.stubGlobal('print', print);
    root().querySelector<HTMLButtonElement>('#grant-print-button')!.click();
    expect(print).toHaveBeenCalled();
    vi.unstubAllGlobals();
    await verifyAccessibility(root());
  });
});
