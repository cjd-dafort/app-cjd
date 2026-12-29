import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { overview as accounts, wait } from '../cash/cash.testing';
import { DueOverview, currentFiscalYear } from './dues.models';
import { dueOverview, grid, line, recorded } from './dues.testing';
import { PaymentPage } from './payment-page';

const YEAR = currentFiscalYear();
const PAY = `/api/admin/dues/m1/${YEAR}/payments`;

describe('PaymentPage (encaisser une cotisation)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<PaymentPage>;

  async function open(
    inputs: { member?: string; year?: string; members?: string } = { member: 'm1' },
    data: DueOverview = dueOverview(),
  ) {
    await TestBed.configureTestingModule({
      imports: [PaymentPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Membre essai',
      initials: 'ME',
      role: 'TREASURER',
      hasPassword: true,
    });
    fixture = TestBed.createComponent(PaymentPage);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    http.expectOne(`/api/admin/dues?fiscalYear=${inputs.year ?? YEAR}`).flush(data);
    http.expectOne('/api/admin/cashbook/accounts').flush(accounts());
    await wait(fixture);
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    http.verify();
  });

  const root = () => fixture.nativeElement as HTMLElement;
  const amount = () => root().querySelector<HTMLInputElement>('#payment-amount')!;

  async function type(value: string) {
    amount().value = value;
    amount().dispatchEvent(new Event('input'));
    await wait(fixture);
  }

  async function click(selector: string) {
    root().querySelector<HTMLElement>(selector)!.click();
    await wait(fixture);
  }

  it('coche les mois dus, propose leur total et encaisse (US2-1, US2-3)', async () => {
    await open();
    expect(root().querySelector('#month-0')!.getAttribute('aria-pressed')).toBe('true');
    expect(root().querySelector('#month-2')!.getAttribute('aria-pressed')).toBe('false');
    expect(amount().value.replace(/\s/g, '')).toBe('1000');
    await verifyAccessibility(root());

    await click('#month-2');
    expect(amount().value.replace(/\s/g, '')).toBe('1500');
    expect(root().textContent).toContain('3 mois : septembre → novembre');
    await click('#payment-account-a1');
    await click('#payment-save-mobile');
    const request = http.expectOne(PAY);
    expect(request.request.body).toMatchObject({
      months: [0, 1, 2],
      amount: 1500,
      expectedDue: 1500,
      accountId: 'a1',
      note: null,
    });
    request.flush(recorded());
    await wait(fixture);
    expect(root().textContent).toContain('Cotisation encaissée');
    expect(root().querySelector('#receipt-number')!.textContent).toContain('CJD-2026-0148');
    await verifyAccessibility(root());
  }, 20_000);

  it('annonce un paiement partiel et bloque un dépassement (US2-5, US2-6)', async () => {
    await open();
    await click('#payment-account-a1');
    await type('700');
    expect(root().querySelector('#payment-partial')!.textContent).toContain('octobre');
    expect(root().querySelector('#payment-partial')!.textContent).toContain('« Partiel »');
    await type('500');
    expect(root().querySelector('#payment-partial')!.textContent).toContain('ne sera pas couvert');
    await type('1 200');
    expect(root().querySelector('#payment-amount-error')!.textContent).toContain('dépasse le dû');
    await click('#payment-save-mobile');
    http.expectNone(PAY);
    expect(amount().getAttribute('aria-invalid')).toBe('true');
  });

  it('met les erreurs sous les champs sans appeler l’API', async () => {
    await open();
    document.body.appendChild(root());
    await type('12,5');
    await click('#payment-save-mobile');
    expect(root().querySelector('#payment-amount-error')!.textContent).toContain('nombre entier');
    expect(root().querySelector('#payment-accountId-error')).not.toBeNull();
    expect(document.activeElement?.id).toBe('payment-amount');
    root().remove();
  });

  it('reprend la situation à jour quand elle a changé (409 DUES_CHANGED)', async () => {
    await open();
    await click('#payment-account-a1');
    await click('#payment-save-mobile');
    http.expectOne(PAY).flush(
      {
        code: 'DUES_CHANGED',
        detail: 'La situation du membre a changé.',
        line: line({ months: grid('PAID', 'DUE'), dueMonths: [1], remainingDue: 500 }),
      },
      { status: 409, statusText: 'Conflict' },
    );
    await wait(fixture);
    expect(root().querySelector('#payment-error')!.textContent).toContain('a changé');
    expect(root().querySelector<HTMLButtonElement>('#month-0')!.disabled).toBe(true);
    expect(fixture.componentInstance.months()).toEqual([1]);
    expect(amount().value).toBe('500');
  });

  it('propose les membres en retard, cherche les autres et écarte les exemptés (US2-2)', async () => {
    const data = dueOverview();
    data.lines.push(line({ memberId: 'm4', name: 'Exempté Essai', status: 'EXEMPT' }));
    await open({}, data);
    const list = () => root().querySelector('fieldset')!.textContent!;
    expect(list()).toContain('Aminetou');
    expect(list()).toContain('Oumar Ba');
    expect(list()).not.toContain('Salou');
    const search = root().querySelector<HTMLInputElement>('#payment-search')!;
    search.value = 'salou';
    search.dispatchEvent(new Event('input'));
    await wait(fixture);
    expect(list()).toContain('Salou Camara');
    search.value = 'exempté';
    search.dispatchEvent(new Event('input'));
    await wait(fixture);
    expect(list()).not.toContain('Exempté Essai');
    expect(root().textContent).toContain('Aucun membre ne correspond.');
  });

  it('explique pourquoi un membre exempté ou sans montant ne peut pas payer', async () => {
    const data = dueOverview();
    data.lines[0] = line({ status: 'EXEMPT' });
    await open({ member: 'm1' }, data);
    expect(root().querySelector('#payment-error')!.textContent).toContain('exempté');
    TestBed.resetTestingModule();
    data.lines[0] = line({
      status: 'UNKNOWN_AMOUNT',
      monthly: null,
      category: null,
      dueMonths: [],
      months: grid().map((m) => ({ ...m, due: null, remaining: 0 })),
    });
    await open({ member: 'm1' }, data);
    expect(root().querySelector('#payment-unknown')!.textContent).toContain('À CONFIRMER');
    expect(root().querySelector('#payment-amount')).toBeNull();
  });

  it('ouvre un exercice passé (US2, mois d’un exercice passé)', async () => {
    await open({ member: 'm1', year: String(YEAR - 1) });
    for (const id of ['#payment-year', '#payment-year-desktop']) {
      expect(root().querySelector<HTMLSelectElement>(id)!.value).toBe(String(YEAR - 1));
    }
    expect(root().querySelector('[role="group"]')!.getAttribute('aria-label')).toContain(
      `${YEAR - 1}-${YEAR}`,
    );
  });

  it('sur ordinateur : tous les membres, motif du blocage et situation après paiement (014.6)', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await open({ members: 'm1,m2' });
    const after = () => root().querySelector('#payment-after')!.textContent!.replace(/\s/g, ' ');
    const reason = () => root().querySelector('#payment-reason')?.textContent?.trim();
    expect(root().querySelector('fieldset')!.textContent).toContain('Salou');
    await click('#payment-account-a1');
    expect(after()).toContain('À jour jusqu’en octobre');
    expect(reason()).toBe('Aucune modification');
    await type('700');
    expect(after()).toContain('Partiel · reste 300 MRU');
    expect(root().querySelector('#payment-partial')!.textContent).toContain('il restera');
    await type('1 200');
    expect(reason()).toBe('Montant supérieur au dû');
    await type('');
    expect(reason()).toBe('Indiquez le montant reçu');
    await verifyAccessibility(root());

    // Sélection du registre : le membre suivant se présente.
    await type('1000');
    const popup = { location: { href: '' }, opener: window, close: vi.fn() };
    const opened = vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    await click('#payment-save');
    // La fenêtre de WhatsApp s'ouvre dans le geste, avant la réponse de l'enregistrement.
    expect(opened).toHaveBeenCalledWith('', '_blank');
    http.expectOne(PAY).flush(recorded());
    await wait(fixture);
    http
      .expectOne('/api/admin/dues/payments/p1/message')
      .flush({ whatsappUrl: 'https://wa.me/22244000000' });
    await wait(fixture);
    expect(popup.location.href).toBe('https://wa.me/22244000000');
    // Les trois colonnes restent ; le récapitulatif dit le résultat.
    expect(root().querySelector('#receipt-summary')!.textContent).toContain('prêt à partir');
    expect(root().querySelector('#payment-amount')).not.toBeNull();
    expect(reason()).toBe('Tout est enregistré');
    expect(root().querySelector('#receipt-whatsapp')).toBeNull();
    await verifyAccessibility(root());
    await click('#receipt-another');
    http.expectOne(`/api/admin/dues?fiscalYear=${YEAR}`).flush(dueOverview());
    await wait(fixture);
    expect(fixture.componentInstance.memberId()).toBe('m2');
  }, 20_000);

  it('sur ordinateur : encaisse même si la fenêtre de WhatsApp est bloquée, et propose l’envoi', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    vi.spyOn(window, 'open').mockReturnValue(null);
    await open();
    await click('#payment-account-a1');
    await click('#payment-save');
    http.expectOne(PAY).flush(recorded());
    await wait(fixture);
    expect(root().querySelector('#receipt-summary')!.textContent).toContain('pas été envoyé');
    expect(root().textContent).toContain('a été bloquée');
    expect(root().querySelector('#receipt-whatsapp')).not.toBeNull();
  });

  it('repart à neuf pour un autre membre', async () => {
    await open();
    await click('#payment-account-a1');
    await click('#payment-save-mobile');
    http.expectOne(PAY).flush(recorded());
    await wait(fixture);
    await click('#receipt-another');
    http.expectOne(`/api/admin/dues?fiscalYear=${YEAR}`).flush(dueOverview());
    await wait(fixture);
    expect(fixture.componentInstance.line()).toBeNull();
    expect(root().querySelector('#payment-save-mobile')!.textContent).toContain(
      'Choisissez un membre',
    );
  });
});
