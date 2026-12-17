import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { CardsPage } from './cards-page';
import { card, memberCard, memberSummary } from './cards.testing';

function simulateScreen(wide: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: wide,
    media: '(min-width: 64rem)',
    addEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

const MEMBERS = [
  memberSummary({ id: 'm1', name: 'Aminetou Mint Ahmed', dueStatus: 'UP_TO_DATE' }),
  memberSummary({ id: 'm2', name: 'Oumar Diallo', dueStatus: 'LATE' }),
  memberSummary({ id: 'm3', name: 'Hawa Ba', dueStatus: 'EXEMPT' }),
  memberSummary({ id: 'm4', name: 'Ibrahima Touré', dueStatus: 'LATE' }),
];
const CARDS = [
  card({ id: 'c1', memberId: 'm1', memberNumber: 'CJD-0003' }),
  card({
    id: 'c4',
    memberId: 'm4',
    memberNumber: 'CJD-0009',
    status: 'REVOKED',
    revocationReason: 'LOST',
  }),
];

describe('CardsPage (cartes de membre)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<CardsPage>;

  async function open(wide: boolean) {
    simulateScreen(wide);
    await TestBed.configureTestingModule({
      imports: [CardsPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CardsPage);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne((r) => r.url === '/api/admin/members').flush(MEMBERS);
    http
      .expectOne((r) => r.url === '/api/admin/cards')
      .flush({ fiscalYear: 2026, fiscalYearLabel: '2026-2027', cards: CARDS });
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('téléphone : compteurs, états des cartes et liens vers chaque carte', async () => {
    await open(false);
    expect(fixture.componentInstance.counts()).toEqual({
      ACTIVE: 1,
      TO_GENERATE: 1,
      BLOCKED: 1,
      REVOKED: 1,
    });
    const links = root().querySelectorAll('ul a');
    expect(links.length).toBe(4);
    expect(root().querySelector('a[href="/cards/m2"]')!.textContent).toContain('Bloquée');
    expect(root().textContent).toContain('Générer 1 cartes');
    await verifyAccessibility(root());
  }, 20_000);

  it('filtre « À générer » et génère les cartes à jour', async () => {
    await open(false);
    fixture.componentInstance.filter.set('TO_GENERATE');
    fixture.detectChanges();
    expect(root().querySelectorAll('ul a').length).toBe(1);
    (root().querySelector('#cards-generate-all-mobile') as HTMLButtonElement).click();
    await wait(fixture);
    http.expectOne('/api/admin/members/m3/cards').flush(card({ id: 'c3', memberId: 'm3' }));
    await wait(fixture);
    http.expectOne((r) => r.url === '/api/admin/members').flush(MEMBERS);
    http
      .expectOne((r) => r.url === '/api/admin/cards')
      .flush({
        fiscalYear: 2026,
        fiscalYearLabel: '2026-2027',
        cards: [...CARDS, card({ id: 'c3', memberId: 'm3' })],
      });
    await wait(fixture);
    expect(root().textContent).toContain('1 carte(s) générée(s).');
  });

  it('ordinateur : tableau, panneau du membre sélectionné et planche des cartes cochées', async () => {
    await open(true);
    expect(root().querySelectorAll('tbody tr').length).toBe(4);
    http.expectOne('/api/admin/members/m1/card').flush(memberCard());
    await wait(fixture);
    const boxes = root().querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]');
    expect(boxes[1].disabled).toBe(true);
    boxes[0].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.sheetIds()).toEqual(['c1']);
    await verifyAccessibility(root());
  }, 20_000);
});
