import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { CashPage } from './cash-page';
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
    options: {
      wide?: boolean;
      role?: Role;
      list?: AccountList;
      journal?: TransactionPage;
      toClose?: string;
    } = {},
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
    if (options.wide) {
      http
        .expectOne('/api/admin/cashbook/closings')
        .flush({ nextMonth: options.toClose ?? null, last: null, canClose: false });
      http
        .expectOne('/api/admin/cashbook/counts')
        .flush([{ balance: 18400, last: { at: '2026-09-30T17:00:00Z', by: null, gap: 0 } }]);
      if (options.toClose) {
        await wait(fixture);
        http
          .expectOne(`/api/admin/cashbook/closings/${options.toClose}/checks`)
          .flush({ operationCount: 41 });
      }
    }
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

  it('sur ordinateur : le mois à clôturer est rappelé, à la place du lien d’en-tête (013.6)', async () => {
    await open({ wide: true, toClose: '2026-09' });
    const banner = q('#closing-banner').textContent!.replace(/\s/g, ' ');
    expect(banner).toContain('Septembre à clôturer');
    expect(banner).toContain('41 opérations validées, écart de caisse 0 MRU');
    expect(banner).toContain('Espèces attendues aujourd’hui : 18 400 MRU');
    expect(q('#closing-banner-link').getAttribute('href')).toBe('/cash/closing');
    expect(root().querySelector('#closing-link')).toBeNull();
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

  it('sur ordinateur : la liste commune et l’en-tête remplacent cartes, bandeau et panneau (SPEC 011.2)', async () => {
    await open({ wide: true });
    expect(q('ui-data-list')).toBeTruthy();
    for (const gone of [
      '#pending-banner',
      '#pending-panel',
      '#journal-heading',
      '#quick-expense',
    ]) {
      expect(root().querySelector(gone), gone).toBeNull();
    }
    expect(q('#closing-link').getAttribute('href')).toBe('/cash/closing');
    expect(q('#manage-accounts')).toBeTruthy();
    expect(q('#new-expense').classList).toContain('bg-gold');
  });

  it('un seul bouton doré : « Dépense » devient ordinaire quand la fiche est ouverte (US2-4)', async () => {
    await open({ wide: true, role: 'ADMIN' });
    q<HTMLButtonElement>('#row-t1').click();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/transactions/t1').flush(detail());
    await wait(fixture);
    http.match((r) => r.url.includes('allocation')).forEach((r) => r.flush([]));
    http.expectOne('/api/admin/cashbook/accounts').flush(overview());
    expect(q('#new-expense').classList).not.toContain('bg-gold');
    expect(q('#transaction-validate').classList).toContain('bg-gold');
    expect(root().querySelectorAll('header .bg-gold, aside .bg-gold')).toHaveLength(1);
  });

  it('lien « À faire » : l’onglet « À valider » ou le filtre « Rejetée », sur toutes les dates', async () => {
    for (const [status, tab, filter] of [
      ['PENDING', 'PENDING', null],
      ['REJECTED', null, 'REJECTED'],
    ] as const) {
      TestBed.resetTestingModule();
      stubMatchMedia(true);
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          {
            provide: ActivatedRoute,
            useValue: { snapshot: { queryParamMap: convertToParamMap({ status }) } },
          },
        ],
      });
      http = TestBed.inject(HttpTestingController);
      fixture = TestBed.createComponent(CashPage);
      fixture.detectChanges();
      await wait(fixture);
      const { params } = http.expectOne(
        (r) => r.url === '/api/admin/cashbook/transactions',
      ).request;
      expect(params.get('tab')).toBe(tab);
      expect(params.get('status')).toBe(filter);
      expect(params.has('from')).toBe(false);
      http.match(() => true);
    }
  });

  it('sur ordinateur aussi, un écran ouvert remplace la liste, qui garde son état (FR-017)', async () => {
    await open({ wide: true });
    q<HTMLButtonElement>('#list-tab-EXPENSE').click();
    await wait(fixture);
    http.expectOne((r) => r.url === '/api/admin/cashbook/transactions').flush(page());
    fixture.componentInstance.child.set(true);
    await wait(fixture);
    expect(root().querySelector('ui-data-list')).toBeNull();
    expect(root().querySelector('h1')!.textContent).toContain('Caisse');
    fixture.componentInstance.child.set(false);
    await wait(fixture);
    expect(q('#list-tab-EXPENSE').getAttribute('aria-selected')).toBe('true');
    const again = http.expectOne((r) => r.url === '/api/admin/cashbook/transactions');
    expect(again.request.params.get('tab')).toBe('EXPENSE');
    again.flush(page());
  });

  it('les catégories ne se gèrent que par un administrateur', async () => {
    await open({ role: 'TREASURER' });
    expect(root().querySelector('#manage-categories')).toBeNull();
    TestBed.resetTestingModule();
    await open({ role: 'ADMIN' });
    expect(q('#manage-categories')).toBeTruthy();
  });

  it('est accessible (axe), au téléphone et sur ordinateur', async () => {
    await open({ wide: false });
    await verifyAccessibility(root());
    TestBed.resetTestingModule();
    await open({ wide: true });
    await verifyAccessibility(root());
  });
});
