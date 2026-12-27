import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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

const MEDIA = {
  id: 'p1',
  version: 0,
  slot: 'ACTION',
  ratio: '3:2',
  typeMime: 'image/jpeg',
  preview: '/media/p1.jpg',
  altFr: 'Des élèves en classe',
  altAr: null,
  width: 960,
  height: 640,
  variants: [{ width: 960, height: 640, format: 'webp', url: '/media/p1.webp', weight: 71680 }],
};

/** Action publiable en français : elle a une photo. */
function ready(
  remains: Partial<ActionAdmin> = {},
  content: Partial<ActionContent> = {},
): ActionAdmin {
  return action({ working: working({ photoId: 'p1', ...content }), ...remains });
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

  async function flushPhoto(f: ComponentFixture<unknown>, altFr: string | null = MEDIA.altFr) {
    http.expectOne('/api/admin/media/p1').flush({ ...MEDIA, altFr });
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
    expect(el(f, 'action-description-ar-help').textContent).toContain(
      'n’apparaîtra pas sur le site arabe',
    );
  });

  it('sur ordinateur : une langue à la fois, libellés arabes, sans défaut d’accessibilité', async () => {
    const f = await open('a1', action(), true);
    expect(el(f, 'action-title-fr')).not.toBeNull();
    expect(el(f, 'action-title-ar')).toBeNull();
    await verifyAccessibility(root(f));
    el<HTMLButtonElement>(f, 'action-tab-ar').click();
    await wait(f);
    expect(root(f).querySelector('label[for="action-title-ar"]')!.textContent).toBe('العنوان');
    await verifyAccessibility(root(f));
  });

  it('au téléphone : sans défaut d’accessibilité', async () => {
    const f = await open('a1');
    await verifyAccessibility(root(f));
  });

  it('l’aperçu suit la saisie, dans la langue de l’onglet (US1-2)', async () => {
    const f = await open('a1', action(), true);
    const preview = () => el(f, 'action-preview').textContent;
    enter(f, 'action-title-fr', 'Titre en cours');
    await wait(f);
    expect(preview()).toContain('Titre en cours');
    expect(preview()).toContain('Dafort · 4 juillet 2026');
    enter(f, 'action-title-fr', '');
    await wait(f);
    expect(preview()).toContain('[Titre]');
    el<HTMLButtonElement>(f, 'action-tab-ar').click();
    await wait(f);
    expect(preview()).toContain('يوم توجيهي');
    expect(preview()).toContain('[النص]');
    expect(root(f).querySelector('#action-preview ui-action-card')!.getAttribute('dir')).toBe(
      'rtl',
    );
  });

  it.each([
    ['DRAFT', 'Publier'],
    ['PUBLISHED', 'Publier les modifications'],
  ] as const)(
    'ordinateur, action %s : le bouton suit le statut choisi (US1-3)',
    async (status, label) => {
      const f = await open('a1', action({ status }), true);
      el<HTMLButtonElement>(f, 'action-target-PUBLISHED').click();
      await wait(f);
      expect(el(f, 'button-publish').textContent!.trim()).toBe(label);
      expect(el(f, 'button-save')).toBeNull();
      el<HTMLButtonElement>(f, 'action-target-DRAFT').click();
      await wait(f);
      expect(el(f, 'button-save').textContent!.trim()).toBe('Enregistrer le brouillon');
      expect(el(f, 'button-publish')).toBeNull();
    },
  );

  it.each([
    ['Titre manquant', { title: { fr: null, ar: null } }, 'action-title-fr'],
    ['Description manquante', { description: { fr: null, ar: null } }, 'action-description-fr'],
    ['Photo manquante', { photoId: null }, 'action-photo-choose'],
  ] as const)(
    '%s : raison près du bouton, rien n’est envoyé (US1-4, FR-007)',
    async (reason, gap, target) => {
      const f = await open('a1', ready({ status: 'DRAFT' }, gap), true);
      document.body.appendChild(root(f));
      if (gap && !('photoId' in gap)) {
        await flushPhoto(f);
      }
      el<HTMLButtonElement>(f, 'action-target-PUBLISHED').click();
      await wait(f);
      expect(el(f, 'button-reason').textContent).toContain(reason);
      const button = el(f, 'button-publish');
      expect(button.getAttribute('aria-disabled')).toBe('true');
      expect(button.getAttribute('aria-describedby')).toBe('button-reason');
      button.click();
      await wait(f);
      expect(document.activeElement?.id).toBe(target);
      root(f).remove();
    },
  );

  it('description de la photo manquante : dite près du bouton, focus sur le champ (US1-4)', async () => {
    const f = await open('a1', ready({ status: 'DRAFT' }));
    document.body.appendChild(root(f));
    await flushPhoto(f, null);
    expect(el(f, 'button-reason').textContent).toContain('Description de la photo manquante');
    el<HTMLButtonElement>(f, 'button-publish').click();
    await wait(f);
    expect(document.activeElement?.id).toBe('action-photo-alt-fr');
    root(f).remove();
  });

  it('action en ligne sans saisie : « Aucune modification » (FR-007)', async () => {
    const f = await open('a1', ready(), true);
    await flushPhoto(f);
    expect(el(f, 'button-reason').textContent).toContain('Aucune modification');
    enter(f, 'action-title-fr', 'Autre titre');
    await wait(f);
    expect(el(f, 'button-publish').getAttribute('aria-disabled')).toBeNull();
  });

  it('arabe incomplet : avertit avant la publication, sans la bloquer (US1-5, FR-006)', async () => {
    const f = await open('a1', ready({ status: 'DRAFT' }), true);
    await flushPhoto(f);
    el<HTMLButtonElement>(f, 'action-target-PUBLISHED').click();
    await wait(f);
    expect(el(f, 'action-arabic').textContent).toContain('elle ne sera pas publiée');
    expect(el(f, 'button-reason').textContent).toContain('Seul le français sera publié');
    el<HTMLButtonElement>(f, 'button-publish').click();
    await wait(f);
    http
      .expectOne({ method: 'POST', url: '/api/admin/actions/a1/publish' })
      .flush({ action: ready(), warnings: [], unfeatured: [] });
    await wait(f);
    expect(root(f).textContent).toContain('Action publiée');
  });

  it('« Compléter l’arabe » ouvre l’onglet arabe sur le premier champ vide', async () => {
    const f = await open('a1');
    document.body.appendChild(root(f));
    el<HTMLButtonElement>(f, 'button-complete-arabic').click();
    await wait(f);
    expect(document.activeElement?.id).toBe('action-description-ar');
    root(f).remove();
  });

  it('arrivée depuis « Publier » de la fiche : dit ce qui manque (FR-004)', async () => {
    history.replaceState({ publish: true }, '');
    const f = await open('a1', ready({ status: 'DRAFT' }, { photoId: null }), true);
    expect(root(f).querySelector('[role="alert"]')!.textContent).toContain('Photo manquante');
    expect(el(f, 'button-publish')).not.toBeNull();
    history.replaceState(null, '');
  });

  it('brouillon d’une action en ligne : le site garde la version publiée', async () => {
    const f = await open('a1', action(), true);
    enter(f, 'action-title-fr', 'Autre titre');
    el<HTMLButtonElement>(f, 'action-target-DRAFT').click();
    await wait(f);
    el<HTMLButtonElement>(f, 'button-save').click();
    await wait(f);
    http
      .expectOne({ method: 'PUT', url: '/api/admin/actions/a1' })
      .flush(action({ status: 'PUBLISHED_MODIFIED' }));
    await wait(f);
    expect(root(f).textContent).toContain('Le site garde la version publiée.');
    expect(el(f, 'badge-status').textContent).toContain('Modifications non publiées');
  });

  it('une photo illisible reste liée à l’action à l’enregistrement', async () => {
    const f = await open('a1', ready());
    http.expectOne('/api/admin/media/p1').flush({}, { status: 503, statusText: 'KO' });
    await wait(f);
    enter(f, 'action-title-fr', 'Autre titre');
    await submit(f);
    const request = http.expectOne({ method: 'PUT', url: '/api/admin/actions/a1' });
    expect(request.request.body.photoId).toBe('p1');
    request.flush(ready());
    await wait(f);
    http.expectOne('/api/admin/media/p1').flush(MEDIA);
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

  it('au téléphone : trois chiffres au plus (US2-2)', async () => {
    const f = await open('a1');
    for (let i = 0; i < 4; i++) {
      el<HTMLButtonElement>(f, 'action-add-result').click();
      await wait(f);
    }
    expect(el(f, 'action-add-result').getAttribute('aria-disabled')).toBe('true');
    expect(root(f).querySelectorAll('[id^="action-results-"][id$="-remove"]').length).toBe(3);
  });

  it('sur ordinateur : trois lignes ; mention et chiffres dans l’aperçu ; les lignes vides ne partent pas (US2-1, US2-2)', async () => {
    const f = await open('a1', action(), true);
    expect(root(f).querySelectorAll('[id^="action-results-"][id$="-value"]').length).toBe(3);
    enter(f, 'action-results-1-value', '34');
    enter(f, 'action-results-1-label-fr', 'candidats');
    await wait(f);
    const preview = el(f, 'action-preview');
    expect(preview.querySelector('dd[data-figure]')!.textContent!.trim()).toBe('34');
    expect(preview.textContent).toContain('Co-organisée');
    el<HTMLButtonElement>(f, 'button-publish').click(); // photo manquante : rien ne part
    await wait(f);
    el<HTMLButtonElement>(f, 'action-target-DRAFT').click();
    await wait(f);
    el<HTMLButtonElement>(f, 'button-save').click();
    await wait(f);
    const request = http.expectOne({ method: 'PUT', url: '/api/admin/actions/a1' });
    expect(request.request.body.results).toEqual([
      { value: '34', label: { fr: 'candidats', ar: '' } },
    ]);
    // L'API parle de la première ligne reçue : l'erreur revient sur la deuxième de l'écran.
    request.flush(
      { detail: 'KO', errors: [{ field: 'results[0].value', message: 'Indiquez un chiffre' }] },
      { status: 422, statusText: 'Unprocessable' },
    );
    await wait(f);
    expect(el(f, 'action-results-1-value-error').textContent).toContain('Indiquez un chiffre');
    expect(el(f, 'action-results-0-value-error')).toBeNull();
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

  it('sans saisie, rien n’est demandé en quittant (FR-008)', async () => {
    const f = await open('a1', ready());
    expect(f.componentInstance.canLeave()).toBe(true); // photo encore en lecture : ce n'est pas une saisie
    await flushPhoto(f);
    expect(f.componentInstance.canLeave()).toBe(true);
    expect(el(f, 'link-history').getAttribute('href')).toBe('/actions/a1/history');
  });

  it('pendant le chargement, on quitte sans confirmation (SPEC 029, US3)', async () => {
    const f = await start('a1', true);
    expect(f.componentInstance.canLeave()).toBe(true);
    expect(el(f, 'link-close').getAttribute('href')).toBe('/actions/a1');
    http.expectOne('/api/admin/actions/a1').flush(action());
    await wait(f);
  });

  it('nouvelle action vide : fermée sans demande et sans création', async () => {
    const f = await open(undefined, action(), true);
    expect(f.componentInstance.canLeave()).toBe(true);
    expect(el(f, 'link-close').getAttribute('href')).toBe('/actions');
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
    expect(document.activeElement?.id).toBe('editor-heading');
    enter(f, 'action-title-fr', 'Autre titre');
    await wait(f);
    el<HTMLButtonElement>(f, 'action-target-DRAFT').click();
    await wait(f);
    el<HTMLButtonElement>(f, 'button-save').click();
    await wait(f);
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
      expect(f.componentInstance.canLeave()).toBe(true);
      expect(root(f).querySelectorAll('#link-history')).toHaveLength(1);
      expect(el(f, 'confirmation-leave').hasAttribute('open')).toBe(false);
    },
  );

  it('avec une saisie non enregistrée : « Quitter sans enregistrer ? » ; rester garde la saisie (FR-008)', async () => {
    const f = await open('a1');
    enter(f, 'action-title-fr', 'Titre modifié');
    const answer = f.componentInstance.canLeave();
    await wait(f);
    expect(root(f).querySelector('#confirmation-leave-title')?.textContent).toContain(
      'Quitter sans enregistrer ?',
    );
    el<HTMLButtonElement>(f, 'button-leave-cancel').click();
    await wait(f);
    expect(await answer).toBe(false);
    expect(el(f, 'action-title-fr').value).toBe('Titre modifié');

    const second = f.componentInstance.canLeave();
    await wait(f);
    el<HTMLButtonElement>(f, 'button-leave-confirm').click();
    expect(await second).toBe(true);
  });

  it('Échap dans « Quitter sans enregistrer ? » : on reste (FR-008)', async () => {
    const f = await open('a1');
    enter(f, 'action-title-fr', 'Titre modifié');
    const answer = f.componentInstance.canLeave();
    await wait(f);
    el(f, 'confirmation-leave').dispatchEvent(new Event('close'));
    expect(await answer).toBe(false);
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

  it('sur ordinateur : historique, dépublication, une et suppression sont dans la fiche', async () => {
    const f = await open('a1', action(), true);
    for (const id of ['link-history', 'button-delete', 'button-unpublish', 'action-featured']) {
      expect(el(f, id), id).toBeNull();
    }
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
    expect(text).toContain('dépubliez-la plutôt');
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
          results: [{ value: '11 / 34', label: { fr: 'admis', ar: null } }],
        }),
      }),
    );
    el<HTMLButtonElement>(f, 'action-tab-ar').click();
    await wait(f);
    expect(el(f, 'action-results-0-label-ar').className).toContain('border-warning');
    expect(el(f, 'action-results-0-label-ar-help').textContent).toContain(
      'masqué sur le site arabe',
    );
  });
});
