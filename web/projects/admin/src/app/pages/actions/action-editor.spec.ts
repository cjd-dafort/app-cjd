import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { member } from '../../layout/testing';
import { verifyAccessibility } from '../../testing/axe';
import { ActionEditor } from './action-editor';
import { ActionAdmin, ActionContent, ActionList } from './actions.models';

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

const LIST: ActionList = {
  schoolYears: [
    { start: 2026, label: '2026-2027' },
    { start: 2025, label: '2025-2026' },
    { start: 2024, label: '2024-2025' },
  ],
  currentSchoolYear: 2026,
  canDelete: true,
  actions: [],
};

function working(remains: Partial<ActionContent> = {}): ActionContent {
  return {
    photoId: null,
    date: '2026-07-04',
    schoolYear: 2025,
    place: { fr: 'Dafort', ar: 'دافورت' },
    title: { fr: 'Journée d’orientation', ar: 'يوم توجيهي' },
    description: { fr: 'Organisée avec l’AJDD.', ar: null },
    shortNote: { fr: 'Co-organisée', ar: 'بالشراكة' },
    featured: false,
    results: [],
    ...remains,
  };
}

function action(remains: Partial<ActionAdmin> = {}): ActionAdmin {
  return {
    id: 'a1',
    version: 2,
    status: 'PUBLISHED',
    working: working(),
    photo: null,
    updatedBy: 'Salou Camara',
    updatedAt: '2026-10-10T18:40:00Z',
    publishedAt: '2026-10-10T18:40:00Z',
    emptyArFields: ['description'],
    completeness: { filled: 3, total: 4 },
    ...remains,
  };
}

describe('ActionEditor (éditeur d’une action)', () => {
  let http: HttpTestingController;

  /** Ouvre l'éditeur sans répondre à la lecture de l'action : son chargement reste en cours. */
  async function start(id: string | undefined, wide = false, role: 'ADMIN' | 'EDITOR' = 'ADMIN') {
    simulateScreen(wide);
    await TestBed.configureTestingModule({
      imports: [ActionEditor],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    TestBed.inject(SessionService).user.set(member(role));
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ActionEditor);
    if (id) {
      fixture.componentRef.setInput('id', id);
    }
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/actions').flush(LIST);
    await wait(fixture);
    return fixture;
  }

  async function open(
    id: string | undefined,
    data = action(),
    wide = false,
    role: 'ADMIN' | 'EDITOR' = 'ADMIN',
  ) {
    const fixture = await start(id, wide, role);
    if (id) {
      http.expectOne(`/api/admin/actions/${id}`).flush(data);
      await wait(fixture);
    }
    return fixture;
  }

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  const el = <T extends HTMLElement = HTMLInputElement>(f: ComponentFixture<unknown>, id: string) =>
    root(f).querySelector(`#${id}`) as T;

  function enter(f: ComponentFixture<unknown>, id: string, value: string) {
    const element = el(f, id);
    element.value = value;
    element.dispatchEvent(new Event(element.tagName === 'SELECT' ? 'change' : 'input'));
    f.detectChanges();
  }

  async function submit(f: ComponentFixture<unknown>) {
    (root(f).querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await wait(f);
  }

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('au téléphone : onglets FR / AR, pastille et « 3 / 4 champs » quand l’arabe est incomplet (US4)', async () => {
    const f = await open('a1');
    expect(el(f, 'action-title-fr').value).toBe('Journée d’orientation');
    expect(el(f, 'action-tab-ar').querySelector('[role="img"]')).not.toBeNull();
    expect(el(f, 'action-completeness').textContent).toContain('3 / 4 champs');
    el<HTMLButtonElement>(f, 'action-tab-ar').click();
    await wait(f);
    expect(el(f, 'action-description-ar').className).toContain('border-warning');
    expect(el(f, 'action-description-ar-help').textContent).toContain('Traduction manquante');
  });

  it('sur ordinateur : colonnes FR | AR côte à côte', async () => {
    const f = await open('a1', action(), true);
    expect(el(f, 'action-title-fr')).not.toBeNull();
    expect(el(f, 'action-title-ar')).not.toBeNull();
    expect(root(f).querySelector('[role="tablist"][aria-label="Langue du contenu"]')).toBeNull();
    await verifyAccessibility(root(f));
  });

  it('nouvelle action : la date préremplit l’année scolaire (US1.6)', async () => {
    const f = await open(undefined);
    expect(el(f, 'action-schoolYear').value).toBe('2026');
    enter(f, 'action-date', '2026-08-31');
    expect(el(f, 'action-schoolYear').value).toBe('2025');
  });

  it('affiche « Le titre est obligatoire » sous le champ (US1.2)', async () => {
    const f = await open(undefined);
    enter(f, 'action-date', '2026-07-04');
    await submit(f);
    const req = http.expectOne({ method: 'POST', url: '/api/admin/actions' });
    req.flush(
      {
        detail: 'Saisie invalide',
        errors: [{ field: 'title.fr', message: 'Le titre est obligatoire' }],
      },
      { status: 422, statusText: 'Unprocessable' },
    );
    await wait(f);
    expect(el(f, 'action-title-fr-error').textContent).toContain('Le titre est obligatoire');
  });

  it('limite les résultats à 4 (US3.4)', async () => {
    const f = await open('a1');
    for (let i = 0; i < 4; i++) {
      el<HTMLButtonElement>(f, 'action-add-result').click();
      await wait(f);
    }
    expect(el(f, 'action-add-result').getAttribute('aria-disabled')).toBe('true');
    el<HTMLButtonElement>(f, 'action-add-result').click();
    await wait(f);
    expect(root(f).querySelectorAll('[id^="action-results-"][id$="-remove"]').length).toBe(4);
  });

  it('annonce le conflit avec l’auteur et l’heure (FR-006)', async () => {
    const f = await open('a1');
    enter(f, 'action-title-fr', 'Nouveau titre');
    await submit(f);
    http
      .expectOne({ method: 'PUT', url: '/api/admin/actions/a1' })
      .flush(
        { detail: 'Conflit', updatedBy: 'Salou', updatedAt: '2026-10-11T18:40:00Z' },
        { status: 409, statusText: 'Conflict' },
      );
    await wait(f);
    expect(el(f, 'action-conflict').textContent).toContain('modifiée par Salou à 18:40');
  });

  it('un éditeur ne voit pas « Supprimer l’action » (US5.3)', async () => {
    const f = await open('a1', action(), false, 'EDITOR');
    expect(el(f, 'button-delete')).toBeNull();
    expect(el(f, 'button-unpublish')).not.toBeNull();
  });

  it('le lien « Historique » mène à l’historique sans demande quand rien n’est modifié (FR-011)', async () => {
    const f = await open('a1');
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    el<HTMLAnchorElement>(f, 'link-history').click();
    await wait(f);
    expect(el(f, 'confirmation-leave').hasAttribute('open')).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/actions', 'a1', 'history']);
  });

  it('pendant le chargement : « Historique » ouvre l’historique, sans confirmation (SPEC 029, US3.1, US3.4)', async () => {
    const f = await start('a1', true);
    await verifyAccessibility(root(f));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    el<HTMLAnchorElement>(f, 'link-history').click();
    await wait(f);
    expect(el(f, 'confirmation-leave').hasAttribute('open')).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/actions', 'a1', 'history']);
    http.expectOne('/api/admin/actions/a1').flush(action());
    await wait(f);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('après un chargement en échec : aucun formulaire, donc aucun doublon ; « Réessayer » charge l’action (SPEC 006)', async () => {
    const f = await start('a1', true);
    const fail = () =>
      http
        .expectOne('/api/admin/actions/a1')
        .flush({}, { status: 503, statusText: 'Service Unavailable' });
    fail();
    await wait(f);
    document.body.appendChild(root(f));
    expect(root(f).querySelector('[role="alert"]')!.textContent).toContain('Réessayer');
    expect(el(f, 'form-action')).toBeNull();
    expect(el(f, 'button-save')).toBeNull();
    expect(el(f, 'button-publish')).toBeNull();
    expect(el(f, 'button-delete')).toBeNull();

    // Nouvel échec : le bouton est toujours là et garde le focus.
    el<HTMLButtonElement>(f, 'button-retry').click();
    await wait(f);
    http.expectOne('/api/admin/actions').flush(LIST);
    await wait(f);
    fail();
    await wait(f);
    expect(document.activeElement?.id).toBe('button-retry');

    el<HTMLButtonElement>(f, 'button-retry').click();
    await wait(f);
    http.expectOne('/api/admin/actions').flush(LIST);
    await wait(f);
    http.expectOne('/api/admin/actions/a1').flush(action());
    await wait(f);
    expect(el(f, 'button-retry')).toBeNull();
    expect(document.activeElement?.id).toBe('action-photo-heading');
    await submit(f);
    http.expectOne({ method: 'PUT', url: '/api/admin/actions/a1' }).flush(action());
    await wait(f);
  });

  it('une autre action en échec : le contenu de la précédente ne reste pas affiché (SPEC 006)', async () => {
    const f = await open('a1');
    f.componentRef.setInput('id', 'a2');
    await wait(f);
    http.expectOne('/api/admin/actions').flush(LIST);
    await wait(f);
    http
      .expectOne('/api/admin/actions/a2')
      .flush({}, { status: 503, statusText: 'Service Unavailable' });
    await wait(f);
    expect(el(f, 'form-action')).toBeNull();
    expect(el(f, 'button-retry')).not.toBeNull();
  });

  it.each([
    ['au téléphone', false],
    ['sur ordinateur', true],
  ])(
    'après un chargement en échec, %s : « Historique » s’ouvre sans confirmation (SPEC 029, FR-010)',
    async (_, wide) => {
      const f = await start('a1', wide);
      http
        .expectOne('/api/admin/actions/a1')
        .flush({}, { status: 500, statusText: 'Internal Server Error' });
      await wait(f);
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      el<HTMLAnchorElement>(f, 'link-history').click();
      await wait(f);
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(root(f).querySelectorAll('#link-history')).toHaveLength(1);
      expect(el(f, 'confirmation-leave').hasAttribute('open')).toBe(false);
    },
  );

  it('avec une saisie non enregistrée : « Quitter sans enregistrer ? » ; rester garde la saisie (FR-011)', async () => {
    const f = await open('a1');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    enter(f, 'action-title-fr', 'Titre modifié');
    el<HTMLAnchorElement>(f, 'link-history').click();
    await wait(f);
    expect(root(f).querySelector('#confirmation-leave-title')?.textContent).toContain(
      'Quitter sans enregistrer ?',
    );
    expect(navigate).not.toHaveBeenCalled();
    expect(document.activeElement?.id).toBe('button-leave-cancel'); // SPEC 027 : Entrée ne perd rien
    el<HTMLButtonElement>(f, 'button-leave-cancel').click();
    await wait(f);
    expect(el(f, 'action-title-fr').value).toBe('Titre modifié');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('« Quitter sans enregistrer » ouvre l’historique (FR-011)', async () => {
    const f = await open('a1');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    enter(f, 'action-title-fr', 'Titre modifié');
    el<HTMLAnchorElement>(f, 'link-history').click();
    await wait(f);
    el<HTMLButtonElement>(f, 'button-leave-confirm').click();
    await wait(f);
    expect(navigate).toHaveBeenCalledWith(['/actions', 'a1', 'history']);
  });

  it('au téléphone : « Historique » dans la carte « Dernière modification », suppression en bas (BO-Mobile-Action)', async () => {
    const f = await open('a1');
    const card = el(f, 'action-last-modification').closest('div')!.parentElement!;
    expect(card.textContent).toContain('Dernière modification');
    expect(el(f, 'action-last-modification').textContent).toContain('Salou Camara ·');
    expect(card.querySelector('#link-history')).not.toBeNull();
    expect(el(f, 'button-delete').textContent).toContain('Supprimer l’action');
    expect(root(f).querySelector('header #button-delete')).toBeNull();
  });

  it('sur ordinateur : « Historique » et la corbeille seule dans l’en-tête (BO-PC-Actions)', async () => {
    const f = await open('a1', action(), true);
    expect(root(f).querySelector('header #link-history ui-icon')).not.toBeNull();
    const trash = root(f).querySelector<HTMLButtonElement>('header #button-delete')!;
    expect(trash.getAttribute('aria-label')).toBe('Supprimer l’action');
    expect(trash.textContent?.trim()).toBe('');
    expect(el(f, 'action-last-modification')).toBeNull();
    await verifyAccessibility(root(f));
  });

  it('une nouvelle action n’a pas de lien « Historique »', async () => {
    const f = await open(undefined);
    expect(el(f, 'link-history')).toBeNull();
  });

  it('supprimer une action en ligne : le texte dit qu’elle disparaît du site, en FR et en AR (US2.1)', async () => {
    const f = await open('a1');
    el<HTMLButtonElement>(f, 'button-delete').click();
    await wait(f);
    const text = el(f, 'confirmation-delete-text').textContent ?? '';
    expect(text).toContain('« Journée d’orientation » disparaît du site, en français et en arabe');
    expect(text).toContain('Ses photos restent dans la médiathèque');
    expect(text).toContain('repassez-la plutôt en brouillon');
    expect(text).toContain('Réservé aux administrateurs');
    expect(el(f, 'button-delete-confirm').className).toContain('bg-error');
  });

  it('supprimer un brouillon : le site n’est pas touché (US2.2)', async () => {
    const f = await open('a1', action({ status: 'DRAFT', publishedAt: null }));
    el<HTMLButtonElement>(f, 'button-delete').click();
    await wait(f);
    const text = el(f, 'confirmation-delete-text').textContent ?? '';
    expect(text).toContain('jamais été publiée');
    expect(text).not.toContain('disparaît du site');
  });

  it('annuler la suppression ne supprime rien', async () => {
    const f = await open('a1');
    el<HTMLButtonElement>(f, 'button-delete').click();
    await wait(f);
    expect(document.activeElement?.id).toBe('button-delete-cancel');
    el<HTMLButtonElement>(f, 'button-delete-cancel').click();
    await wait(f);
    http.expectNone('/api/admin/actions/a1');
  });

  it('publier avec l’arabe incomplet s’ouvre toujours sur « Publier quand même » (SPEC 027)', async () => {
    const f = await open('a1', action({ status: 'DRAFT', publishedAt: null }));
    el<HTMLButtonElement>(f, 'button-publish').click();
    await wait(f);
    expect(document.activeElement?.id).toBe('button-publish-anyway');
    http.expectNone('/api/admin/actions/a1/publish');
  });

  it('dépublier rappelle l’API et affiche le brouillon (US5.1)', async () => {
    const f = await open('a1');
    el<HTMLButtonElement>(f, 'button-unpublish').click();
    await wait(f);
    http
      .expectOne({ method: 'POST', url: '/api/admin/actions/a1/unpublish' })
      .flush(action({ status: 'DRAFT', publishedAt: null }));
    await wait(f);
    expect(el(f, 'badge-status').textContent).toContain('Brouillon');
    expect(el(f, 'button-unpublish')).toBeNull();
  });

  it('erreur réseau : message lisible', async () => {
    const f = await open('a1');
    el<HTMLButtonElement>(f, 'button-unpublish').click();
    await wait(f);
    http
      .expectOne('/api/admin/actions/a1/unpublish')
      .error(new ProgressEvent('error'), { status: 0 } as Partial<HttpErrorResponse>);
    await wait(f);
    expect(root(f).querySelector('[role="alert"]')!.textContent!.trim()).not.toBe('');
  });

  it('signale un libellé arabe de résultat manquant (FR-011)', async () => {
    const f = await open(
      'a1',
      action({
        working: working({
          results: [{ admitted: 11, total: 34, label: { fr: 'admis', ar: null } }],
        }),
      }),
    );
    expect(el(f, 'action-results-0-label-ar').className).toContain('border-warning');
    expect(el(f, 'action-results-0-label-ar-help').textContent).toContain(
      'masqué sur le site arabe',
    );
  });
});
