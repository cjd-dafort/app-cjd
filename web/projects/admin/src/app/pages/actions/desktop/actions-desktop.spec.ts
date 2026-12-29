import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../../testing/axe';
import { UndoToast } from '../../../shared/undo-toast';
import { ActionList, ActionListItem } from '../actions.models';
import { ActionsDesktop } from './actions-desktop';

async function wait(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 4; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

function item(id: string, title: string, remains: Partial<ActionListItem> = {}): ActionListItem {
  return {
    id,
    title,
    place: 'Dafort',
    date: '2026-07-04',
    schoolYear: 2025,
    position: 0,
    featured: false,
    status: 'PUBLISHED',
    arIncomplete: false,
    thumbnail: null,
    updatedBy: null,
    updatedAt: null,
    ...remains,
  };
}

const LIST: ActionList = {
  schoolYears: [{ start: 2025, label: '2025-2026' }],
  currentSchoolYear: 2025,
  canDelete: true,
  actions: [
    item('a', 'Soutien au bac', { position: 1 }),
    item('b', 'Orientation', { position: 2, arIncomplete: true, place: 'Kaédi' }),
    item('c', 'Vacances', { position: 0, featured: true, status: 'PUBLISHED_MODIFIED' }),
    item('d', 'Recensement', { schoolYear: 2024, status: 'DRAFT' }),
  ],
};

describe('ActionsDesktop (planche BO-PC-Actions)', () => {
  let http: HttpTestingController;

  async function open() {
    await TestBed.configureTestingModule({
      imports: [ActionsDesktop],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ActionsDesktop);
    await wait(fixture);
    http.expectOne('/api/admin/actions').flush(LIST);
    await wait(fixture);
    return fixture;
  }

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  const rows = (f: ComponentFixture<unknown>) =>
    Array.from(root(f).querySelectorAll('tbody tr')).map((r) => r.getAttribute('data-row'));

  afterEach(() => http.verify());

  it('un onglet par année puis « Toutes », à la une en tête et sans poignée', async () => {
    const f = await open();

    const tabs = Array.from(root(f).querySelectorAll('[role="tab"]')).map((t) =>
      t.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(tabs).toEqual(['2025-2026 3', '2024-2025 1', 'Toutes 4']);
    expect(rows(f)).toEqual(['c', 'a', 'b']);
    expect(root(f).querySelector('#move-c')).toBeNull();
    expect(root(f).querySelector('#move-a')).not.toBeNull();
    expect(root(f).querySelector('[aria-label="Modifications non publiées"]')).not.toBeNull();
    await verifyAccessibility(root(f));
  });

  it('cherche par titre ou lieu et filtre la version arabe', async () => {
    const f = await open();
    const list = f.componentInstance.list;

    await list.setFilter('arabic', 'TODO');
    await wait(f);
    expect(rows(f)).toEqual(['b']);
    await list.setFilter('arabic', '');
    list.search('kaedi');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await wait(f);

    expect(rows(f)).toEqual(['b']);
  });

  it('les flèches de la poignée changent l’ordre dans l’année, avec « Annuler »', async () => {
    const f = await open();

    root(f)
      .querySelector('#move-b')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await wait(f);
    const order = http.expectOne('/api/admin/actions/order');
    expect(order.request.body).toEqual({ schoolYear: 2025, ids: ['c', 'b', 'a'] });
    order.flush(null);
    await wait(f);
    http.expectOne('/api/admin/actions').flush(LIST);
    await wait(f);

    expect(TestBed.inject(UndoToast).message()).toBe('Ordre mis à jour sur le site');
    expect(TestBed.inject(UndoToast).undoable()).toBe(true);
  });

  it('une action ne passe pas devant celle à la une', async () => {
    const f = await open();

    root(f)
      .querySelector('#move-a')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await wait(f);

    http.expectNone('/api/admin/actions/order');
  });
});
