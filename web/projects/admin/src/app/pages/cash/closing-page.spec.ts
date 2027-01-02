import { UndoToast } from '../../shared/undo-toast';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { CashCount, ClosingChecks, ClosingOverview } from './cash.models';
import { wait } from './cash.testing';
import { ClosingPage } from './closing-page';

const BASE = '/api/admin/cashbook';

const COUNT: CashCount = {
  accountId: 'a1',
  accountName: 'Espèces',
  balance: 18400,
  pendingExpenses: 0,
  pendingGap: false,
  last: null,
};

const OVERVIEW: ClosingOverview = { nextMonth: '2026-09', last: null, canClose: true };

const CHECKS: ClosingChecks = {
  month: '2026-09',
  pendingCount: 2,
  cashAccounts: 1,
  countedAccounts: 1,
  countedOn: '2026-09-30',
  expenseCount: 9,
  missingReceipts: 0,
  duesWithoutReceipt: 1,
  income: 38200,
  expense: 21750,
  balance: 153350,
  accountCount: 4,
  operationCount: 41,
  datesPending: 0,
};

describe('ClosingPage (contrôle de caisse et clôture, SPEC 013.3)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ClosingPage>;

  async function flush(
    counts: CashCount[] = [COUNT],
    overview: ClosingOverview = OVERVIEW,
    checks: ClosingChecks = CHECKS,
  ) {
    http.expectOne({ method: 'GET', url: `${BASE}/counts` }).flush(counts);
    http.expectOne({ method: 'GET', url: `${BASE}/closings` }).flush(overview);
    await wait(fixture);
    if (overview.nextMonth) {
      http.expectOne(`${BASE}/closings/${overview.nextMonth}/checks`).flush(checks);
    }
    await wait(fixture);
  }

  async function open(...data: Parameters<typeof flush>) {
    await TestBed.configureTestingModule({
      imports: [ClosingPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ClosingPage);
    fixture.detectChanges();
    await wait(fixture);
    await flush(...data);
  }

  const q = <T extends HTMLElement>(selector: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
  const text = (selector: string) => (q(selector)?.textContent ?? '').replace(/\s+/g, ' ').trim();

  async function count(value: string) {
    const input = q<HTMLInputElement>('#count-amount')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await wait(fixture);
  }

  afterEach(() => http.verify());

  it('affiche l’écart en direct, avec la note qui convient (US1)', async () => {
    await open();
    expect(text('#count-gap')).toBe('—');
    await count('18 000');
    expect(text('#count-gap')).toBe('−400 MRU');
    expect(text('#count-gap-note')).toContain('à valider par un administrateur autre que vous');
    await count('18400');
    expect(text('#count-gap')).toBe('0 MRU');
    expect(q('#count-gap-note')).toBeNull();
    expect(text('#count-exact-note')).toContain('Caisse juste');
    await verifyAccessibility(fixture.nativeElement);
  });

  it('enregistre le montant compté avec le solde affiché, puis recharge', async () => {
    await open();
    await count('18000');
    q<HTMLButtonElement>('#count-save')!.click();
    const request = http.expectOne({ method: 'POST', url: `${BASE}/counts` });
    expect(request.request.body).toEqual({
      accountId: 'a1',
      countedAmount: 18000,
      theoreticalBalance: 18400,
    });
    request.flush(COUNT);
    await wait(fixture);
    await flush([
      {
        ...COUNT,
        pendingGap: true,
        last: { at: '2026-10-01T10:00:00Z', by: 'Membre essai', gap: -400 },
      },
    ]);
    expect(text('#count-last')).toContain('1 oct. par Membre essai, écart de −400 MRU');
    expect(q('#count-gap-pending')).not.toBeNull();
  });

  it('refuse une saisie vide sans appeler l’API et montre un refus de l’API', async () => {
    await open();
    q<HTMLButtonElement>('#count-save')!.click();
    await wait(fixture);
    expect(text('#count-error')).toContain('Saisissez le montant compté');

    await count('18000');
    q<HTMLButtonElement>('#count-save')!.click();
    http
      .expectOne({ method: 'POST', url: `${BASE}/counts` })
      .flush({ detail: 'Le solde a changé.' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    await flush([{ ...COUNT, balance: 17000 }]);
    expect(text('#count-error')).toContain('Le solde a changé.');
    expect(text('#count-balance')).toContain('17');
  });

  it('liste les vérifications, les opérations à valider en tête, et les totaux (US2)', async () => {
    await open();
    const checks = [...fixture.nativeElement.querySelectorAll('#closing-checks li')].map(
      (li: HTMLElement) => li.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(checks[0]).toBe('Attention : 2 opérations de septembre encore à valider');
    expect(checks[1]).toContain('Fait : Contrôle des espèces fait le');
    expect(checks[2]).toContain('Tous les justificatifs de dépense présents (9)');
    expect(checks[3]).toContain('1 cotisation encaissée sans reçu');
    expect(text('#closing-totals')).toContain('Solde fin septembre, 4 comptes');
  });

  it('demande confirmation puis clôture le mois', async () => {
    await open();
    q<HTMLButtonElement>('#closing-open')!.click();
    await wait(fixture);
    expect(text('#closing-dialog')).toContain('Clôturer septembre 2026 ?');
    expect(text('#closing-pending-warning')).toContain('2 opérations');
    await verifyAccessibility(fixture.nativeElement);
    q<HTMLButtonElement>('#closing-confirm')!.click();
    http
      .expectOne({ method: 'POST', url: `${BASE}/closings/2026-09` })
      .flush({ ...OVERVIEW, nextMonth: null });
    await wait(fixture);
    await flush([COUNT], {
      nextMonth: null,
      last: { month: '2026-09', by: 'Membre essai', at: '2026-10-03T09:00:00Z' },
      canClose: true,
    });
    expect(text('#closing-pill')).toBe('Clôturé');
    expect(text('#closing-done')).toContain('Septembre est clôturé par');
    expect(q('#closing-open')).toBeNull();
    expect(TestBed.inject(UndoToast).message()).toBe('Septembre 2026 est clôturé');
  });

  it('sur ordinateur : bouton en tête, total des opérations et confirmation dans la carte', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await open();
    expect(q('#closing-open')!.closest('header')).not.toBeNull();
    expect(text('#closing-operations')).toBe('41');
    q<HTMLButtonElement>('#closing-open')!.click();
    await wait(fixture);
    expect(q('#closing-dialog')).toBeNull();
    expect(text('#closing-confirm-title')).toBe('Clôturer septembre 2026 ?');
    expect(fixture.nativeElement.textContent).toContain('par une annulation datée');
    await verifyAccessibility(fixture.nativeElement);
    q<HTMLButtonElement>('#closing-cancel')!.click();
    await wait(fixture);
    expect(q('#closing-confirm')).toBeNull();
    vi.unstubAllGlobals();
  });

  it('le trésorier voit les vérifications sans pouvoir clôturer', async () => {
    await open([COUNT], { ...OVERVIEW, canClose: false });
    expect(q('#closing-checks')).not.toBeNull();
    expect(q('#closing-open')).toBeNull();
    expect(text('#closing-reserved')).toContain('Seul un administrateur');
  });

  it('dit qu’il n’y a pas de compte Espèces', async () => {
    await open([]);
    expect(q('#count-form')).toBeNull();
    expect(text('#count-none')).toContain('Aucun compte Espèces actif');
  });

  it('attend la date des versements repris : nombre affiché, pas de bouton, lien vers la liste (SPEC 038, US5-7)', async () => {
    await open([COUNT], OVERVIEW, { ...CHECKS, datesPending: 3 });
    expect(text('#check-dates')).toContain('3 versements repris à date à confirmer');
    expect(q('#closing-open')).toBeNull();
    expect(q('#closing-dates a')!.getAttribute('href')).toBe('/cash?status=DATE_PENDING');
    await verifyAccessibility(fixture.nativeElement);
  });
});
