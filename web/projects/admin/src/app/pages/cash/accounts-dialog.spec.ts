import { Component, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AccountsDialog } from './accounts-dialog';
import { BANKILY, CASH, overview, wait } from './cash.testing';

@Component({
  imports: [AccountsDialog],
  template: `<bo-accounts-dialog [open]="open()" (closed)="open.set(false)" />`,
})
class Host {
  readonly open = signal(true);
}

describe('AccountsDialog (comptes)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Host>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/accounts').flush(overview());
    await wait(fixture);
  });

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;

  it('crée un compte avec son solde d’ouverture (US1-1)', async () => {
    q<HTMLButtonElement>('#account-create').click();
    await wait(fixture);
    const name = q<HTMLInputElement>('#account-name');
    name.value = 'Banque (essai)';
    name.dispatchEvent(new Event('input'));
    const type = q<HTMLSelectElement>('#account-type');
    type.value = 'BANK';
    type.dispatchEvent(new Event('change'));
    const opening = q<HTMLInputElement>('#account-opening');
    opening.value = '2000';
    opening.dispatchEvent(new Event('input'));
    q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
    await wait(fixture);
    const call = http.expectOne({ method: 'POST', url: '/api/admin/cashbook/accounts' });
    expect(call.request.body).toEqual({
      name: 'Banque (essai)',
      type: 'BANK',
      openingBalance: 2000,
    });
    call.flush({ ...CASH, id: 'a3' });
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/accounts').flush(overview());
    await wait(fixture);
    expect(root().textContent).toContain('Compte « Banque (essai) » créé.');
  });

  it('un compte avec opérations se désactive mais ne se supprime pas (US1-4)', async () => {
    expect(root().querySelector('#account-delete-a1')).toBeNull();
    expect(q('#account-delete-a2')).toBeTruthy();
    q<HTMLButtonElement>('#account-toggle-a1').click();
    await wait(fixture);
    const call = http.expectOne({ method: 'PATCH', url: '/api/admin/cashbook/accounts/a1' });
    expect(call.request.body).toEqual({ active: false, version: 0 });
    call.flush({ ...CASH, active: false });
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/accounts').flush(overview());
    await wait(fixture);
  });

  it('Bankily sans numéro dans les paramètres : repère [À CONFIRMER]', () => {
    expect(root().textContent).toContain('[À CONFIRMER]');
    expect(BANKILY.settingsNumber).toBeNull();
  });

  it('le solde d’ouverture est figé quand le compte a des opérations', async () => {
    q<HTMLButtonElement>('#account-edit-a1').click();
    await wait(fixture);
    expect(q<HTMLInputElement>('#account-opening').disabled).toBe(true);
    expect(root().textContent).toContain('Figé : ce compte a déjà des opérations.');
  });
});
