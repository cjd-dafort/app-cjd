import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { UndoToast } from '../../shared/undo-toast';
import { verifyAccessibility } from '../../testing/axe';
import { overview as accounts, wait } from '../cash/cash.testing';
import { DueLine, currentFiscalYear } from './dues.models';
import { grid, line, recorded } from './dues.testing';
import { PayStep } from './pay-step';

const YEAR = currentFiscalYear();
const PAY = `/api/admin/dues/m1/${YEAR}/payments`;

describe('PayStep (encaisser dans le panneau, SPEC 014.4)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<PayStep>;
  let changed: ReturnType<typeof vi.fn<() => void>>;
  let paid: ReturnType<typeof vi.fn<() => void>>;

  async function open(role: Role, due: Partial<DueLine> = {}, list = accounts()) {
    await TestBed.configureTestingModule({
      imports: [PayStep],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Membre essai',
      initials: 'ME',
      role,
      hasPassword: true,
    });
    fixture = TestBed.createComponent(PayStep);
    changed = vi.fn<() => void>();
    paid = vi.fn<() => void>();
    fixture.componentRef.setInput('line', line(due));
    fixture.componentRef.setInput('year', YEAR);
    fixture.componentRef.setInput('changed', changed);
    fixture.componentInstance.paid.subscribe(() => paid());
    fixture.detectChanges();
    http.expectOne('/api/admin/cashbook/accounts').flush(list);
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const confirm = () => root().querySelector<HTMLButtonElement>('#pay-confirm')!;
  const click = async (selector: string) => {
    root().querySelector<HTMLButtonElement>(selector)!.click();
    await wait(fixture);
  };

  it('choisit d’avance les mois dus et propose trois mois d’avance', async () => {
    await open('TREASURER');
    const pressed = [...root().querySelectorAll('[id^="pay-month-"]')].map((b) =>
      b.getAttribute('aria-pressed'),
    );
    expect(pressed).toEqual(['true', 'true', 'false', 'false', 'false']);
    expect(confirm().textContent).toMatch(/Encaisser 1\s000\sMRU/);
    await verifyAccessibility(root());
  });

  it('reste grisé sans mois choisi', async () => {
    await open('TREASURER');
    await click('#pay-month-0');
    await click('#pay-month-1');
    expect(confirm().textContent!.trim()).toBe('Choisissez un mois');
    expect(confirm().disabled).toBe(true);
  });

  it('sans dette, choisit le premier mois à venir (encaisser d’avance)', async () => {
    await open('TREASURER', {
      status: 'UP_TO_DATE',
      remainingDue: 0,
      dueMonths: [],
      months: grid('PAID', 'PAID'),
    });
    expect(root().querySelector('#pay-month-2')!.getAttribute('aria-pressed')).toBe('true');
    expect(root().querySelectorAll('[id^="pay-month-"]').length).toBe(4);
  });

  it('encaisse le membre affiché et l’annonce ; l’administrateur peut annuler', async () => {
    await open('ADMIN');
    await click('#pay-confirm');
    const request = http.expectOne({ method: 'POST', url: PAY });
    expect(request.request.body).toMatchObject({ months: [0, 1], amount: 1000 });
    request.flush(recorded());
    await wait(fixture);
    const toast = TestBed.inject(UndoToast);
    expect(toast.message()).toContain('encaissés pour Aminetou');
    expect(changed).toHaveBeenCalled();
    expect(paid).toHaveBeenCalled();
    toast.runUndo();
    await wait(fixture);
    http.expectOne({ method: 'POST', url: '/api/admin/dues/payments/p1/cancel' }).flush(null);
    await wait(fixture);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('ne propose pas « Annuler » au trésorier (seul l’administrateur annule)', async () => {
    await open('TREASURER');
    await click('#pay-confirm');
    http.expectOne({ method: 'POST', url: PAY }).flush(recorded());
    await wait(fixture);
    expect(TestBed.inject(UndoToast).undoable()).toBe(false);
  });

  it('« Passer » n’enregistre rien, et reste inactif pendant un encaissement (US3-2)', async () => {
    await open('TREASURER');
    fixture.componentRef.setInput('position', 'Membre 1 sur 3');
    await wait(fixture);
    const skipped = vi.fn<() => void>();
    fixture.componentInstance.skip.subscribe(() => skipped());
    await click('#pay-skip');
    expect(skipped).toHaveBeenCalledTimes(1);
    await click('#pay-confirm');
    await click('#pay-skip');
    expect(skipped).toHaveBeenCalledTimes(1);
    http.expectOne({ method: 'POST', url: PAY }).flush(recorded());
    await wait(fixture);
  });

  it('explique pourquoi on ne peut pas encaisser sans compte actif', async () => {
    await open('TREASURER', {}, { ...accounts(), accounts: [] });
    expect(confirm().disabled).toBe(true);
    expect(root().textContent).toContain('Aucun compte actif.');
  });

  it('Échap revient à la fiche', async () => {
    await open('TREASURER');
    const back = vi.fn<() => void>();
    fixture.componentInstance.back.subscribe(() => back());
    root().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(back).toHaveBeenCalled();
  });

  it('garde l’étape ouverte quand l’encaissement échoue', async () => {
    await open('TREASURER');
    await click('#pay-confirm');
    http
      .expectOne({ method: 'POST', url: PAY })
      .flush({ detail: 'Refusé' }, { status: 400, statusText: 'x' });
    await wait(fixture);
    expect(paid).not.toHaveBeenCalled();
    expect(root().querySelector('[role="alert"]')!.textContent).not.toBe('');
  });
});
