import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { overview, wait } from '../cash/cash.testing';
import { PaymentDialog } from './payment-dialog';

describe('PaymentDialog (encaisser une cotisation)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<PaymentDialog>;

  beforeEach(async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    await TestBed.configureTestingModule({
      imports: [PaymentDialog],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaymentDialog);
    fixture.componentRef.setInput('target', {
      memberId: 'm1',
      name: 'Aminetou',
      fiscalYear: 2026,
      label: '2026-2027',
      remaining: 500,
    });
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/accounts').flush(overview());
    await wait(fixture);
  });

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;

  it('préremplit le reste dû et demande le choix devant un excédent', async () => {
    expect(root().querySelector<HTMLInputElement>('#payment-amount')!.value).toBe('500');
    fixture.componentInstance.form.patchValue({ amount: 800, accountId: 'a1' });
    root().querySelector<HTMLButtonElement>('#payment-save')!.click();
    await wait(fixture);
    const request = http.expectOne('/api/admin/dues/m1/2026/payments');
    expect(request.request.body.overpayment).toBeUndefined();
    request.flush(
      { code: 'OVERPAYMENT', remaining: 500, detail: 'x' },
      { status: 409, statusText: 'Conflict' },
    );
    await wait(fixture);
    expect(root().textContent).toContain("Lier l'excédent à l'exercice suivant");
    root().querySelector<HTMLButtonElement>('#payment-carry-forward')!.click();
    await wait(fixture);
    const second = http.expectOne('/api/admin/dues/m1/2026/payments');
    expect(second.request.body.overpayment).toBe('CARRY_FORWARD');
    second.flush([]);
  });

  it('refuse un montant non entier sans appeler l’API', async () => {
    fixture.componentInstance.form.patchValue({ amount: 12.5 });
    root().querySelector<HTMLButtonElement>('#payment-save')!.click();
    await wait(fixture);
    expect(root().textContent).toContain('nombre entier de MRU');
    http.expectNone('/api/admin/dues/m1/2026/payments');
  });
});
