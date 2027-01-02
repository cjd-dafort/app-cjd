import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { CashPage } from './cash-page';
import { periodRange } from './cash-periods';
import { AccountList, TransactionPage } from './cash.models';
import { CATEGORIES, overview, page, wait } from './cash.testing';

function stubMatchMedia(matches: boolean): void {
  vi.stubGlobal('matchMedia', () => ({
    matches,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe('CashJournalMobile, dans la page Caisse (téléphone)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<CashPage>;

  async function open(
    options: { wide?: boolean; role?: Role; list?: AccountList; journal?: TransactionPage } = {},
  ) {
    stubMatchMedia(options.wide ?? false);
    await TestBed.configureTestingModule({
      imports: [CashPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Membre essai',
      initials: 'ME',
      role: options.role ?? 'TREASURER',
      hasPassword: true,
    });
    fixture = TestBed.createComponent(CashPage);
    fixture.detectChanges();
    await wait(fixture);
    flushAll(options.list ?? overview(), options.journal ?? page());
    await wait(fixture);
  }

  function flushAll(list: AccountList, journal: TransactionPage) {
    http.match('/api/admin/cashbook/accounts').forEach((r) => r.flush(list));
    http.match('/api/admin/cashbook/categories').forEach((r) => r.flush(CATEGORIES));
    http
      .match((r) => r.url === '/api/admin/cashbook/transactions')
      .forEach((r) => r.flush(journal));
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('montre l’exercice, le total disponible, les comptes et le rappel des dépenses à valider (US1)', async () => {
    await open();
    expect(root().textContent).toContain('Exercice 2026-2027');
    expect(q('#cash-total').textContent!.replace(/\s/g, ' ')).toContain('130 950');
    expect(q('#account-a1').textContent).toContain('Espèces');
    expect(q('#account-a1').textContent!.replace(/\s/g, ' ')).toContain('18 400');
    expect(q('#pending-banner').textContent).toContain('2 opérations à valider');
  });

  it('une carte de compte filtre le journal ; un second appui retire le filtre', async () => {
    await open();
    q<HTMLButtonElement>('#account-a2').click();
    await wait(fixture);
    const call = http.expectOne((r) => r.url === '/api/admin/cashbook/transactions');
    expect(call.request.params.get('accountId')).toBe('a2');
    call.flush(page({ items: [] }));
    await wait(fixture);
    expect(q('#account-a2').getAttribute('aria-pressed')).toBe('true');
    expect(q('#journal-empty')).toBeTruthy();
    q<HTMLButtonElement>('#account-a2').click();
    await wait(fixture);
    const again = http.expectOne((r) => r.url === '/api/admin/cashbook/transactions');
    expect(again.request.params.has('accountId')).toBe(false);
    again.flush(page());
  });

  it('le bandeau « à valider » affiche les dépenses en attente sur toutes les dates', async () => {
    await open();
    q<HTMLButtonElement>('#pending-banner').click();
    await wait(fixture);
    const call = http.expectOne((r) => r.url === '/api/admin/cashbook/transactions');
    expect(call.request.params.get('status')).toBe('PENDING');
    expect(call.request.params.has('from')).toBe(false);
    call.flush(page());
  });

  it('au téléphone : liste « Dernières opérations » avec montant signé et pastille', async () => {
    await open({ wide: false });
    expect(root().querySelector('table')).toBeNull();
    const row = q('#row-t1');
    expect(row.textContent).toContain('Cahiers et stylos (essai)');
    expect(row.textContent).toContain('−');
    expect(row.textContent).toContain('À valider');
    expect(q('#row-t2').textContent).toContain('↔');
    expect(q('#quick-expense')).toBeTruthy();
  });

  it('au téléphone, chaque liste de filtres interroge le journal et revient à la première page (FR-010)', async () => {
    await open();
    const choose = async (id: string, value: string) => {
      const select = q<HTMLSelectElement>(id);
      select.value = value;
      select.dispatchEvent(new Event('change'));
      await wait(fixture);
      const call = http.expectOne((r) => r.url === '/api/admin/cashbook/transactions');
      call.flush(page());
      await wait(fixture);
      return call.request.params;
    };
    expect((await choose('#filter-account', 'a2')).get('accountId')).toBe('a2');
    expect((await choose('#filter-category', CATEGORIES[0].id)).get('categoryId')).toBe(
      CATEGORIES[0].id,
    );
    expect((await choose('#filter-type', 'EXPENSE')).get('type')).toBe('EXPENSE');
    const params = await choose('#filter-status', 'PENDING');
    expect(params.get('status')).toBe('PENDING');
    expect(params.get('page')).toBe('0');
    expect((await choose('#filter-period', 'ALL')).has('from')).toBe(false);
    expect((await choose('#filter-account', '')).has('accountId')).toBe(false);
  });

  it('les listes de filtres affichent le filtre appliqué par une carte ou le bandeau', async () => {
    await open();
    q<HTMLButtonElement>('#account-a2').click();
    await wait(fixture);
    http.expectOne((r) => r.url === '/api/admin/cashbook/transactions').flush(page());
    await wait(fixture);
    expect(q<HTMLSelectElement>('#filter-account').value).toBe('a2');
    q<HTMLButtonElement>('#account-a2').click();
    await wait(fixture);
    http.expectOne((r) => r.url === '/api/admin/cashbook/transactions').flush(page());
    await wait(fixture);
    expect(q<HTMLSelectElement>('#filter-account').value).toBe('');
    TestBed.resetTestingModule();
    await open({ wide: false });
    q<HTMLButtonElement>('#pending-banner').click();
    await wait(fixture);
    http.expectOne((r) => r.url === '/api/admin/cashbook/transactions').flush(page());
    await wait(fixture);
    expect(q<HTMLSelectElement>('#filter-status').value).toBe('PENDING');
    expect(q<HTMLSelectElement>('#filter-period').value).toBe('ALL');
  });

  it('pied du journal : « Solde du mois » pour un mois, « Solde de la période » sinon (FR-019)', async () => {
    await open();
    expect(q('#journal-footer').textContent).toContain('Solde du mois');
    expect(q('#export-csv').textContent).toContain('Exporter (CSV, Excel)');
    const select = q<HTMLSelectElement>('#filter-period');
    select.value = 'FISCAL_YEAR';
    select.dispatchEvent(new Event('change'));
    await wait(fixture);
    http.expectOne((r) => r.url === '/api/admin/cashbook/transactions').flush(page());
    await wait(fixture);
    expect(q('#journal-footer').textContent).toContain('Solde de la période');
  });

  it('sans compte, invite à en créer un', async () => {
    await open({ list: overview({ accounts: [], total: 0, pendingCount: 0 }) });
    expect(root().textContent).toContain('Aucun compte pour l’instant');
    expect(root().querySelector('#pending-banner')).toBeNull();
  });

  it('période : mois, mois précédent, exercice (1er septembre → 31 août)', () => {
    const day = new Date(2026, 9, 15);
    expect(periodRange('MONTH', day)).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    expect(periodRange('PREVIOUS_MONTH', day)).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    expect(periodRange('FISCAL_YEAR', day)).toEqual({ from: '2026-09-01', to: '2027-08-31' });
    expect(periodRange('FISCAL_YEAR', new Date(2027, 2, 1))).toEqual({
      from: '2026-09-01',
      to: '2027-08-31',
    });
    expect(periodRange('ALL', day)).toEqual({ from: null, to: null });
  });

  it('signale et filtre les versements à date à confirmer, sur toutes les dates (SPEC 038, US5-1)', async () => {
    const journal = page();
    journal.items[1] = { ...journal.items[1], type: 'INCOME', datePending: true };
    await open({ journal });
    expect(q('#row-t2').textContent).toContain('Date à confirmer');
    expect(q('#row-t1').textContent).not.toContain('Date à confirmer');

    const status = q<HTMLSelectElement>('#filter-status');
    status.value = 'DATE_PENDING';
    status.dispatchEvent(new Event('change'));
    await wait(fixture);
    const request = http.expectOne((r) => r.url === '/api/admin/cashbook/transactions');
    expect(request.request.params.get('datePending')).toBe('true');
    expect(request.request.params.has('status')).toBe(false);
    expect(request.request.params.has('from')).toBe(false);
    request.flush(journal);
    await wait(fixture);
  });
});
