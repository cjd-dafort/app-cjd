import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { member } from '../../layout/testing';
import { verifyAccessibility } from '../../testing/axe';
import { ActionSheet } from './action-sheet';
import { ActionAdmin, ActionList, ActionListItem } from './actions.models';

async function wait(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

function item(id: string, position: number, remains: Partial<ActionListItem> = {}): ActionListItem {
  return {
    id,
    title: `Action ${id}`,
    schoolYear: 2025,
    position,
    featured: false,
    status: 'PUBLISHED',
    place: 'Dafort',
    date: '2026-07-04',
    arIncomplete: false,
    thumbnail: null,
    updatedBy: null,
    updatedAt: null,
    ...remains,
  };
}

const list = (...actions: ActionListItem[]): ActionList => ({
  schoolYears: [{ start: 2025, label: '2025-2026' }],
  currentSchoolYear: 2025,
  canDelete: true,
  actions,
});

const ACTION: ActionAdmin = {
  id: 'b',
  version: 4,
  status: 'PUBLISHED',
  working: {
    photoId: 'p1',
    date: '2026-07-04',
    schoolYear: 2025,
    place: { fr: 'Dafort', ar: null },
    title: { fr: 'Action b', ar: 'نشاط' },
    description: { fr: 'Texte', ar: 'نص' },
    shortNote: { fr: null, ar: null },
    featured: false,
    results: [],
  },
  photo: { src: '/media/p1.jpg', alt: 'Des élèves' },
  updatedBy: 'Salou Camara',
  updatedAt: '2026-10-10T18:40:00Z',
  publishedAt: '2026-10-10T18:40:00Z',
  emptyArFields: [],
  completeness: { filled: 3, total: 3 },
};

const LIST = list(item('a', 0, { featured: true }), item('b', 1), item('c', 2));

describe('ActionSheet (fiche d’une action, SPEC 006.3)', () => {
  let http: HttpTestingController;

  async function open(
    action: ActionAdmin = ACTION,
    actions: ActionList = LIST,
    role: 'ADMIN' | 'EDITOR' = 'ADMIN',
  ) {
    TestBed.configureTestingModule({
      imports: [ActionSheet],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(SessionService).user.set(member(role));
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ActionSheet);
    fixture.componentRef.setInput('id', action.id);
    fixture.detectChanges();
    await answer(fixture, action, actions);
    return fixture;
  }

  async function answer(
    f: ComponentFixture<ActionSheet>,
    action: ActionAdmin,
    actions: ActionList,
  ) {
    http.expectOne(`/api/admin/actions/${action.id}`).flush(action);
    http.expectOne('/api/admin/actions').flush(actions);
    await wait(f);
  }

  const el = <T extends HTMLElement = HTMLElement>(f: ComponentFixture<unknown>, id: string) =>
    (f.nativeElement as HTMLElement).querySelector(`#${id}`) as T;
  const text = (f: ComponentFixture<unknown>) => (f.nativeElement as HTMLElement).textContent!;

  afterEach(() => http.verify());

  it('montre l’action, sa position et « Modifier » vers l’éditeur (US1-1)', async () => {
    const f = await open();
    expect(text(f)).toContain('Dafort · 4 juillet 2026');
    expect(text(f)).toContain('2 sur 3');
    expect(el(f, 'link-edit').getAttribute('href')).toBe('/actions/b/edit');
    await verifyAccessibility(f.nativeElement);
  });

  it('nomme l’action remplacée avant, puis la met à la une (US3-1, US3-2)', async () => {
    const f = await open();
    expect(el(f, 'sheet-featured-hint').textContent).toContain('Remplacerait « Action a ».');
    el<HTMLInputElement>(f, 'sheet-featured-switch').click();
    await wait(f);
    const request = http.expectOne({ method: 'PUT', url: '/api/admin/actions/b/featured' });
    expect(request.request.body).toEqual({ version: 4, featured: true });
    const updated = { ...ACTION, version: 5, working: { ...ACTION.working, featured: true } };
    request.flush({ action: updated, unfeatured: ['Action a'] });
    await wait(f);
    await answer(f, updated, list(item('a', 0), item('b', 1, { featured: true }), item('c', 2)));
    expect(el(f, 'sheet-message').textContent).toContain(
      '« Action a » redevient une carte normale.',
    );
    expect(el(f, 'sheet-featured')).not.toBeNull();
    expect(el(f, 'sheet-featured-hint').textContent).toContain('en tête de 2025-2026');
    expect(el(f, 'sheet-up')).toBeNull(); // l'action à la une ne se déplace pas
  });

  it('année sans action à la une : le dit', async () => {
    const f = await open(ACTION, list(item('b', 0)));
    expect(el(f, 'sheet-featured-hint').textContent).toContain(
      'Aucune action à la une cette année.',
    );
  });

  it('modifiée ailleurs : refus avec l’auteur, l’interrupteur revient (cas limite)', async () => {
    const f = await open();
    el<HTMLInputElement>(f, 'sheet-featured-switch').click();
    await wait(f);
    http
      .expectOne('/api/admin/actions/b/featured')
      .flush(
        { detail: 'Conflit', updatedBy: 'Fatou', updatedAt: '2026-10-11T18:40:00Z' },
        { status: 409, statusText: 'Conflict' },
      );
    await wait(f);
    expect(f.nativeElement.querySelector('[role="alert"]')!.textContent).toContain('par Fatou');
    expect(el<HTMLInputElement>(f, 'sheet-featured-switch').checked).toBe(false);
    expect(el(f, 'sheet-reload')).not.toBeNull();
  });

  it('descend l’action, sans passer devant celle à la une', async () => {
    const f = await open();
    expect(el(f, 'sheet-up').getAttribute('aria-disabled')).toBe('true');
    el(f, 'sheet-down').click();
    await wait(f);
    const request = http.expectOne({ method: 'PUT', url: '/api/admin/actions/order' });
    expect(request.request.body).toEqual({ schoolYear: 2025, ids: ['a', 'c', 'b'] });
    request.flush(null);
    await wait(f);
    await answer(f, ACTION, list(item('a', 0, { featured: true }), item('c', 1), item('b', 2)));
    expect(text(f)).toContain('3 sur 3');
  });

  it('« Publier » avec un manque français ouvre l’éditeur, sans rien publier (FR-004)', async () => {
    const draft: ActionAdmin = {
      ...ACTION,
      status: 'DRAFT',
      working: { ...ACTION.working, description: { fr: null, ar: null } },
    };
    const f = await open(draft, list(item('b', 0, { status: 'DRAFT' })));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    el(f, 'button-publish').click();
    await wait(f);
    expect(navigate).toHaveBeenCalledWith(['/actions', 'b', 'edit'], { state: { publish: true } });
  });

  it('publie une action complète', async () => {
    const f = await open({ ...ACTION, status: 'DRAFT' }, LIST);
    el(f, 'button-publish').click();
    await wait(f);
    http
      .expectOne({ method: 'POST', url: '/api/admin/actions/b/publish' })
      .flush({ action: ACTION, warnings: [], unfeatured: [] });
    await wait(f);
    await answer(f, ACTION, LIST);
    expect(el(f, 'sheet-message').textContent).toContain('Action publiée');
    expect(el(f, 'button-unpublish')).not.toBeNull();
  });

  it('dit qu’une version arabe incomplète ne sera pas publiée (FR-006)', async () => {
    const f = await open({
      ...ACTION,
      working: { ...ACTION.working, description: { fr: 'Texte', ar: null } },
    });
    expect(el(f, 'sheet-arabic')).not.toBeNull();
  });

  it('un éditeur ne voit pas « Supprimer »', async () => {
    const f = await open(ACTION, LIST, 'EDITOR');
    expect(el(f, 'button-delete')).toBeNull();
    expect(el(f, 'link-history')).not.toBeNull();
  });

  it('supprimer demande confirmation, puis revient à la liste', async () => {
    const f = await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    el(f, 'button-delete').click();
    await wait(f);
    el(f, 'button-delete-confirm').click();
    await wait(f);
    http.expectOne({ method: 'DELETE', url: '/api/admin/actions/b' }).flush(null);
    await wait(f);
    http.match(() => true).forEach((r) => r.flush({}, { status: 404, statusText: 'KO' }));
    expect(navigate).toHaveBeenCalledWith(['/actions'], { state: { notice: 'Action supprimée.' } });
  });
});
