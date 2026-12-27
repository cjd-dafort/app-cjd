import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardSearch } from './dashboard-search';

describe('Recherche du tableau de bord (SPEC 030, FR-006)', () => {
  afterEach(() => vi.useRealTimers());

  async function create() {
    await TestBed.configureTestingModule({
      imports: [DashboardSearch],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(DashboardSearch);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const type = (value: string) => {
      const input = root.querySelector('input')!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    return { fixture, root, type, http: TestBed.inject(HttpTestingController) };
  }

  it('attend la fin de la saisie, mène à la fiche et annonce le reste ; « Échap » vide', async () => {
    const { fixture, root, type, http } = await create();
    vi.useFakeTimers();
    type('am');
    type('amina');
    vi.advanceTimersByTime(DashboardSearch.DELAY);
    http.expectOne('/api/admin/search?q=amina').flush({
      results: [{ type: 'MEMBER', id: 'm1', title: 'Aminata Sy', subtitle: 'Membre' }],
      total: 3,
    });
    vi.useRealTimers();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('a')!.getAttribute('href')).toBe('/members/m1');
    expect(root.textContent).toContain('2 autres : précisez la recherche');

    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(root.querySelector('a')).toBeNull();
    expect(root.querySelector('input')!.value).toBe('');
  });

  it('le focus parti avant la réponse : la liste ne s’ouvre pas', async () => {
    const { fixture, root, type, http } = await create();
    vi.useFakeTimers();
    type('amina');
    root
      .querySelector('input')!
      .dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }));
    vi.advanceTimersByTime(DashboardSearch.DELAY);
    http.expectNone('/api/admin/search?q=amina');
    fixture.detectChanges();
    expect(root.querySelector('[role=region]')).toBeNull();
  });

  it('aucun résultat : le dit', async () => {
    const { fixture, root, type, http } = await create();
    vi.useFakeTimers();
    type('zzz');
    vi.advanceTimersByTime(DashboardSearch.DELAY);
    http.expectOne('/api/admin/search?q=zzz').flush({ results: [], total: 0 });
    vi.useRealTimers();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.textContent).toContain('Aucune action ni aucun membre trouvé.');
  });
});
