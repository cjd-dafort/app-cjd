import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../../testing/axe';
import { AllocationField } from './allocation-field';
import { wait } from './cash.testing';

const OPTIONS = {
  grants: [{ id: 'g1', label: 'AJDD · Cours du bac' }],
  actions: [{ id: 'a1', label: 'Cours du soir (2025)' }],
  partners: [],
};

describe('AllocationField (rattachement)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AllocationField>;

  async function open() {
    await TestBed.configureTestingModule({
      imports: [AllocationField],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AllocationField);
    fixture.componentRef.setInput('transactionId', 't1');
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/allocations/options').flush(OPTIONS);
    http
      .expectOne('/api/admin/allocations/t1')
      .flush({ transactionId: 't1', grantId: null, actionId: null, version: null, history: [] });
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;

  afterEach(() => http.verify());

  it('enregistre dès le choix, sans toucher à l’opération, et montre l’historique', async () => {
    await open();
    const select = root().querySelector<HTMLSelectElement>('#allocation-grant')!;
    select.value = 'g1';
    select.dispatchEvent(new Event('change'));
    await wait(fixture);
    const call = http.expectOne('/api/admin/allocations/t1');
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual({ grantId: 'g1', actionId: null, version: null });
    call.flush({
      transactionId: 't1',
      grantId: 'g1',
      actionId: null,
      version: 0,
      history: [
        {
          changedAt: '2026-12-11T10:00:00Z',
          changedBy: 'Trésorier essai',
          grantBefore: null,
          grantAfter: 'g1',
          actionBefore: null,
          actionAfter: null,
        },
      ],
    });
    await wait(fixture);
    expect(root().textContent).toContain('Rattachement enregistré.');
    expect(root().textContent).toContain('Trésorier essai : aucun → AJDD · Cours du bac');
    await verifyAccessibility(root());
  });

  it('annonce un refus (subvention clôturée)', async () => {
    await open();
    const select = root().querySelector<HTMLSelectElement>('#allocation-grant')!;
    select.value = 'g1';
    select.dispatchEvent(new Event('change'));
    await wait(fixture);
    http
      .expectOne('/api/admin/allocations/t1')
      .flush(
        { detail: 'Cette subvention est clôturée : rouvrez-la pour y rattacher une opération.' },
        { status: 422, statusText: 'Unprocessable' },
      );
    await wait(fixture);
    expect(root().querySelector('[role="alert"]')!.textContent).toContain('clôturée');
  });
});
