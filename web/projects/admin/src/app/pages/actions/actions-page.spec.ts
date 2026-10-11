import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { ActionsPage } from './actions-page';
import { ActionList, ActionListItem } from './actions.models';

async function wait(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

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

function item(id: string, title: string, remains: Partial<ActionListItem> = {}): ActionListItem {
  return {
    id,
    title,
    schoolYear: 2025,
    position: 0,
    featured: false,
    status: 'PUBLISHED',
    arIncomplete: false,
    thumbnail: null,
    updatedBy: 'Salou Camara',
    updatedAt: '2026-10-10T18:40:00Z',
    ...remains,
  };
}

const LIST: ActionList = {
  schoolYears: [
    { start: 2025, label: '2025-2026' },
    { start: 2024, label: '2024-2025' },
  ],
  currentSchoolYear: 2025,
  canDelete: true,
  actions: [
    item('a', 'Soutien au bac', { position: 1 }),
    item('b', 'Journée d’orientation', { position: 0, arIncomplete: true }),
    item('c', 'Cours de vacances', { position: 2, status: 'DRAFT' }),
    item('d', 'Recensement', { schoolYear: 2024 }),
  ],
};

describe('ActionsPage (liste des actions)', () => {
  let http: HttpTestingController;

  async function open(wide = false) {
    simulateScreen(wide);
    await TestBed.configureTestingModule({
      imports: [ActionsPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ActionsPage);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/actions').flush(LIST);
    await wait(fixture);
    return fixture;
  }

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  const titles = (f: ComponentFixture<unknown>) =>
    Array.from(root(f).querySelectorAll('[data-title]')).map((e) => e.textContent!.trim());

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('groupe par année avec compteur, dans l’ordre (US6.1)', async () => {
    const f = await open();
    expect(root(f).querySelector('#actions-year-2025')!.textContent).toContain('2025-2026 · 3');
    expect(root(f).querySelector('#actions-year-2024')!.textContent).toContain('2024-2025 · 1');
    expect(titles(f)).toEqual(['Journée d’orientation', 'Soutien au bac', 'Cours de vacances']);
    expect(root(f).textContent).toContain('AR incomplet');
  });

  it('filtre par statut et recherche (US6.2)', async () => {
    const f = await open();
    const select = root(f).querySelector('#actions-status') as HTMLSelectElement;
    select.value = 'DRAFT';
    select.dispatchEvent(new Event('change'));
    await wait(f);
    expect(titles(f)).toEqual(['Cours de vacances']);
    select.value = 'ALL';
    select.dispatchEvent(new Event('change'));
    const search = root(f).querySelector('#actions-search') as HTMLInputElement;
    search.value = 'bac';
    search.dispatchEvent(new Event('input'));
    await wait(f);
    expect(titles(f)).toEqual(['Soutien au bac']);
  });

  it('« Descendre » enregistre le nouvel ordre de l’année (US2.3)', async () => {
    const f = await open();
    (root(f).querySelector('#action-b-down') as HTMLButtonElement).click();
    await wait(f);
    const req = http.expectOne({ method: 'PUT', url: '/api/admin/actions/order' });
    expect(req.request.body).toEqual({ schoolYear: 2025, ids: ['a', 'b', 'c'] });
    req.flush(null);
    await wait(f);
    http.expectOne('/api/admin/actions').flush(LIST);
    await wait(f);
    expect(root(f).querySelector('#actions-announcement')!.textContent).toContain(
      'position 2 sur 3',
    );
  });

  it('est accessible, au téléphone et sur ordinateur', async () => {
    await verifyAccessibility(root(await open()));
  });
});
