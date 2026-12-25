import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { CashPage, periodRange } from './cash-page';
import { AccountList, TransactionPage } from './cash.models';
import { CATEGORIES, detail, overview, page, wait } from './cash.testing';

function stubMatchMedia(matches: boolean): void {
  vi.stubGlobal('matchMedia', () => ({
    matches,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe('CashPage (caisse)', () => {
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

  it('une opération annulée est barrée au journal, au téléphone et sur ordinateur (013.1 FR-005)', async () => {
    const [first, second] = page().items;
    const journal = page({ items: [{ ...first, status: 'CANCELLED' }, second] });
    for (const wide of [false, true]) {
      TestBed.resetTestingModule();
      await open({ wide, journal });
      const amount = (id: string) => q(`#row-${id}`).closest(wide ? 'tr' : 'li')!;
      expect(amount('t1').querySelector('ui-amount')!.classList).toContain('line-through');
      expect(amount('t2').querySelector('ui-amount')!.classList).not.toContain('line-through');
    }
  });

  it('sur ordinateur : tableau du journal avec en-têtes et pied « N opérations »', async () => {
    await open({ wide: true });
    const headers = [...root().querySelectorAll('th')].map((th) => th.textContent!.trim());
    expect(headers.slice(0, 5)).toEqual([
      'Date',
      'Libellé',
      'Catégorie · compte',
      'Montant (MRU)',
      'Statut',
    ]);
    expect(q('#journal-footer').textContent).toContain('2 opérations');
    expect(q<HTMLAnchorElement>('#export-csv').getAttribute('href')).toContain(
      '/api/admin/cashbook/transactions/export.csv?from=',
    );
  });

  it('chaque liste de filtres interroge le journal et revient à la première page (FR-010)', async () => {
    await open({ wide: true });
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
    await open({ wide: true });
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
    // Le bandeau « à valider » est celui du téléphone (sur ordinateur : le panneau, FR-018).
    TestBed.resetTestingModule();
    await open({ wide: false });
    q<HTMLButtonElement>('#pending-banner').click();
    await wait(fixture);
    http.expectOne((r) => r.url === '/api/admin/cashbook/transactions').flush(page());
    await wait(fixture);
    expect(q<HTMLSelectElement>('#filter-status').value).toBe('PENDING');
    expect(q<HTMLSelectElement>('#filter-period').value).toBe('ALL');
  });

  it('« Gérer » et « Catégories » ouvrent leur fenêtre chargée à la demande, focus dans la fenêtre', async () => {
    await open({ role: 'ADMIN', wide: true });
    for (const [button, dialog, url] of [
      ['#manage-accounts', '#accounts-dialog', '/api/admin/cashbook/accounts'],
      ['#manage-categories', '#categories-dialog', '/api/admin/cashbook/categories'],
    ] as const) {
      q<HTMLButtonElement>(button).click();
      await fixture.whenStable();
      await wait(fixture);
      http.match(url).forEach((r) => r.flush(url.endsWith('accounts') ? overview() : CATEGORIES));
      await wait(fixture);
      const element = q<HTMLDialogElement>(dialog);
      expect(element, dialog).toBeTruthy();
      expect(element.open, dialog).toBe(true);
      expect(element.contains(document.activeElement), dialog).toBe(true);
      [...element.querySelectorAll('button')]
        .find((b) => b.textContent!.includes('Fermer'))!
        .click();
      await wait(fixture);
    }
  });

  it('« Pièce » charge le détail puis ouvre la visionneuse avec la série (SPEC 013.2)', async () => {
    await open({ wide: true });
    q<HTMLButtonElement>('#pending-receipt-t1').click();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/transactions/t1').flush(
      detail({
        receipts: [
          { id: 'r1', contentType: 'image/jpeg', size: 1 },
          { id: 'r0', contentType: 'image/jpeg', size: 1 },
        ],
      }),
    );
    await wait(fixture);
    expect(q('#receipt-viewer')).toBeTruthy();
    expect(q('#receipt-viewer-count').textContent).toContain('1 sur 2');
    expect(q('#receipt-viewer-operation').textContent).toContain('Cahiers et stylos');
  });

  it('sur ordinateur : panneau « À valider » à la place du bandeau (FR-018)', async () => {
    await open({ wide: true });
    expect(root().querySelector('#pending-banner')).toBeNull();
    const panel = q('#pending-panel');
    expect(panel.textContent!.replace(/\s/g, ' ')).toContain('2 opérations, total · 20 500');
    // Le trésorier voit la pièce et « Voir », pas de décision.
    expect(q<HTMLButtonElement>('#pending-receipt-t1').getAttribute('aria-haspopup')).toBe(
      'dialog',
    );
    expect(q('#pending-open-t1')).toBeTruthy();
    expect(root().querySelector('#pending-validate-t1')).toBeNull();
    // « Voir les N opérations » seulement quand la liste ne montre pas tout.
    expect(root().querySelector('#pending-all')).toBeNull();
    TestBed.resetTestingModule();
    await open({ wide: true, list: overview({ pendingCount: 7 }) });
    expect(q('#pending-all').textContent).toContain('Voir les 7 opérations');
    q<HTMLButtonElement>('#pending-all').click();
    await wait(fixture);
    const call = http.expectOne((r) => r.url === '/api/admin/cashbook/transactions');
    expect(call.request.params.get('status')).toBe('PENDING');
    call.flush(page());
  });

  it('le panneau interroge les dépenses en attente sur toutes les dates, 5 au plus', async () => {
    stubMatchMedia(true);
    await TestBed.configureTestingModule({
      imports: [CashPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CashPage);
    fixture.detectChanges();
    await wait(fixture);
    const calls = http.match((r) => r.url === '/api/admin/cashbook/transactions');
    const panel = calls.find((c) => c.request.params.get('size') === '5')!;
    expect(panel.request.params.get('status')).toBe('PENDING');
    expect(panel.request.params.has('type')).toBe(false);
    expect(panel.request.params.has('from')).toBe(false);
    calls.forEach((c) => c.flush(page()));
    http.match('/api/admin/cashbook/accounts').forEach((r) => r.flush(overview()));
    http.match('/api/admin/cashbook/categories').forEach((r) => r.flush(CATEGORIES));
    await wait(fixture);
  });

  it('un administrateur autre que l’auteur voit « Refuser » et « Valider » ; le panneau vide le dit', async () => {
    const decidable = page();
    decidable.items[0] = {
      ...decidable.items[0],
      canDecide: true,
      receiptId: null,
      hasReceipt: false,
    };
    await open({ wide: true, role: 'ADMIN', journal: decidable });
    expect(q<HTMLAnchorElement>('#pending-validate-t1').getAttribute('href')).toContain('t1');
    expect(q('#pending-reject-t1')).toBeTruthy();
    expect(root().querySelector('#pending-receipt-t1')).toBeNull();
    expect(root().querySelector('#pending-open-t1')).toBeNull();
    TestBed.resetTestingModule();
    await open({ wide: true, list: overview({ pendingCount: 0, pendingAmount: 0 }) });
    expect(q('#pending-empty').textContent).toContain('Aucune opération à valider');
  });

  it('sur ordinateur aussi, un écran ouvert remplace le journal, en page entière (FR-017)', async () => {
    await open({ wide: true });
    expect(q('#journal-heading')).toBeTruthy();
    fixture.componentInstance.child.set(true);
    await wait(fixture);
    expect(root().querySelector('#journal-heading')).toBeNull();
    expect(root().querySelector('#pending-panel')).toBeNull();
    expect(root().querySelector('h1')!.textContent).toContain('Caisse');
  });

  it('administrateur auteur de la dépense : seuls « Pièce » et « Voir » (US4 n°6)', async () => {
    // `canDecide` faux pour l'auteur, même administrateur : le serveur le calcule (ValidationTests).
    await open({ wide: true, role: 'ADMIN' });
    expect(q('#pending-receipt-t1')).toBeTruthy();
    expect(q('#pending-open-t1')).toBeTruthy();
    expect(root().querySelector('#pending-validate-t1')).toBeNull();
    expect(root().querySelector('#pending-reject-t1')).toBeNull();
  });

  it('le panneau dit quand il ne peut pas charger les dépenses à valider', async () => {
    stubMatchMedia(true);
    await TestBed.configureTestingModule({
      imports: [CashPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CashPage);
    fixture.detectChanges();
    await wait(fixture);
    http.match('/api/admin/cashbook/accounts').forEach((r) => r.flush(overview()));
    http.match('/api/admin/cashbook/categories').forEach((r) => r.flush(CATEGORIES));
    for (const call of http.match((r) => r.url === '/api/admin/cashbook/transactions')) {
      if (call.request.params.get('size') === '5') {
        call.flush({}, { status: 500, statusText: 'Server Error' });
      } else {
        call.flush(page());
      }
    }
    await wait(fixture);
    expect(q('#pending-failed').textContent).toContain('Impossible de charger');
  });

  it('pied du journal : « Solde du mois » pour un mois, « Solde de la période » sinon (FR-019)', async () => {
    await open({ wide: true });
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

  it('les catégories ne se gèrent que par un administrateur', async () => {
    await open({ role: 'TREASURER' });
    expect(root().querySelector('#manage-categories')).toBeNull();
    TestBed.resetTestingModule();
    await open({ role: 'ADMIN' });
    expect(q('#manage-categories')).toBeTruthy();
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

  it('est accessible (axe), au téléphone et sur ordinateur', async () => {
    await open({ wide: false });
    await verifyAccessibility(root());
    TestBed.resetTestingModule();
    await open({ wide: true });
    await verifyAccessibility(root());
  });
});
