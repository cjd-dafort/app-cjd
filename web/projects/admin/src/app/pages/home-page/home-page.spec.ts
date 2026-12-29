import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Media, MediaPicker } from 'ui';
import { verifyAccessibility } from '../../testing/axe';
import { HeroAdmin, HeroContent } from './hero.models';
import { draftLocal } from './local-draft';
import { HomePage } from './home-page';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const EMPTY = { fr: null, ar: null };

function working(remains: Partial<HeroContent> = {}): HeroContent {
  return {
    title: { fr: 'Aidons chaque élève à réussir', ar: 'لنساعد' },
    highlightedWord: { fr: 'réussir', ar: null },
    intro: { fr: 'Des cours de soutien.', ar: null },
    button1: { fr: 'Faire un don', ar: null },
    button2: { fr: 'Devenir bénévole', ar: null },
    photoId: null,
    ...remains,
  };
}

function media(id: string, remains: Partial<Media> = {}): Media {
  return {
    id,
    originalName: 'photo.jpg',
    typeMime: 'image/jpeg',
    slot: 'HERO',
    ratio: '16:9',
    featuredRatio: null,
    width: 1200,
    height: 800,
    weight: 100_000,
    crop: null,
    featuredCrop: null,
    revision: 1,
    variants: [],
    preview: `/media/private/${id}-apercu.jpg`,
    previewComplete: `/media/private/${id}-complet.jpg`,
    altFr: 'Les jeunes du club',
    altAr: 'شباب النادي',
    missingFrDescription: false,
    missingArDescription: false,
    uploadedBy: 'Membre de test',
    uploadedAt: '2026-10-09T10:00:00Z',
    version: 1,
    ...remains,
  };
}

function hero(remains: Partial<HeroAdmin> = {}): HeroAdmin {
  return {
    version: 3,
    status: 'DRAFT',
    working: working(),
    publishedPhotoId: null,
    updatedBy: null,
    updatedAt: null,
    publishedBy: null,
    publishedAt: null,
    emptyArFields: [],
    arCompleteness: { filled: 0, total: 0 },
    ...remains,
  };
}

describe('HomePage', () => {
  let http: HttpTestingController;

  async function open(data: HeroAdmin = hero()) {
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    http.expectOne('/api/admin/hero').flush(data);
    await wait(fixture);
    // La photo choisie est chargée à part, pour le sélecteur de médias.
    for (const httpRequest of http.match((r) => r.url.startsWith('/api/admin/media/'))) {
      httpRequest.flush(media(httpRequest.request.url.split('/').pop()!));
    }
    await wait(fixture);
    return fixture;
  }

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  const field = (f: ComponentFixture<unknown>, id: string) =>
    root(f).querySelector(`#${id}`) as HTMLInputElement | HTMLTextAreaElement;
  const button = (f: ComponentFixture<unknown>, id: string) =>
    root(f).querySelector(`#${id}`) as HTMLButtonElement;

  /** Soumet le formulaire puis laisse les promesses se résoudre (la page attend d'abord le sélecteur de photo). */
  async function submit(f: ComponentFixture<unknown>) {
    (root(f).querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await wait(f);
  }

  async function click(f: ComponentFixture<unknown>, id: string) {
    button(f, id).click();
    await wait(f);
  }

  function enter(f: ComponentFixture<unknown>, id: string, value: string) {
    const element = field(f, id);
    element.value = value;
    element.dispatchEvent(new Event('input'));
    f.detectChanges();
  }

  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('remplit le formulaire avec la version de travail', async () => {
    const fixture = await open();

    expect(field(fixture, 'field-title-fr').value).toBe('Aidons chaque élève à réussir');
    expect(field(fixture, 'field-title-ar').value).toBe('لنساعد');
    expect(field(fixture, 'field-highlightedWord-fr').value).toBe('réussir');
    expect(field(fixture, 'field-button2-fr').value).toBe('Devenir bénévole');
    expect(field(fixture, 'field-title-ar').getAttribute('dir')).toBe('rtl');
    expect(root(fixture).textContent).toContain('Les liens des boutons (dons, contact) sont fixes');
  });

  it('montre le champ « Mot mis en valeur (en or) » avec son aide et son compteur (US2)', async () => {
    const fixture = await open();

    const label = root(fixture).querySelector('label[for="field-highlightedWord-fr"]');
    expect(label?.textContent).toContain('Mot mis en valeur (en or)');
    expect(root(fixture).querySelector('#field-highlightedWord-fr-help')?.textContent).toContain(
      'Doit apparaître tel quel dans le titre.',
    );
    expect(root(fixture).querySelector('#field-highlightedWord-fr-counter')?.textContent).toContain(
      '7 / 90',
    );
    expect(root(fixture).querySelector('#field-highlightedWord-ar')).not.toBeNull(); // un mot par langue
  });

  it('enregistre la saisie avec la version lue et confirme que le site n’a pas changé', async () => {
    const fixture = await open();
    enter(fixture, 'field-title-fr', 'Un nouveau titre');

    await submit(fixture);
    const httpRequest = http.expectOne('/api/admin/hero');
    expect(httpRequest.request.method).toBe('PUT');
    expect(httpRequest.request.body.version).toBe(3);
    expect(httpRequest.request.body.title).toEqual({ fr: 'Un nouveau titre', ar: 'لنساعد' });
    httpRequest.flush(
      hero({
        version: 4,
        working: working({ title: { fr: 'Un nouveau titre', ar: 'لنساعد' } }),
      }),
    );
    await wait(fixture);

    expect(root(fixture).textContent).toContain('Brouillon enregistré');
  });

  it('ouvre l’aperçu dans la langue de l’onglet actif, sans enregistrer un formulaire inchangé', async () => {
    const fixture = await open();
    const popup = { location: { href: '' }, close: vi.fn(), opener: {} };
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    (root(fixture).querySelector('#tab-ar') as HTMLButtonElement).click();
    fixture.detectChanges();

    await click(fixture, 'button-preview');
    await wait(fixture); // formulaire inchangé : aucun enregistrement, la demande d'aperçu part ensuite
    http
      .expectOne('/api/admin/hero/preview?lang=ar')
      .flush({ url: 'http://site/ar?preview=jeton', expiresAt: '2026-10-09T10:10:00Z' });
    await wait(fixture);

    expect(popup.location.href).toBe('http://site/ar?preview=jeton');
    expect(popup.opener).toBeNull();
  });

  it('enregistre d’abord un formulaire modifié avant d’ouvrir l’aperçu', async () => {
    const fixture = await open();
    const popup = { location: { href: '' }, close: vi.fn(), opener: {} };
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    enter(fixture, 'field-title-fr', 'Titre modifié');

    await click(fixture, 'button-preview');
    http.expectOne('/api/admin/hero').flush(
      hero({
        version: 4,
        working: working({ title: { fr: 'Titre modifié', ar: 'لنساعد' } }),
      }),
    );
    await wait(fixture);
    http
      .expectOne('/api/admin/hero/preview?lang=fr')
      .flush({ url: 'http://site/fr?preview=jeton', expiresAt: '2026-10-09T10:10:00Z' });
    await wait(fixture);

    expect(popup.location.href).toBe('http://site/fr?preview=jeton');
  });

  it('n’ouvre aucun aperçu si l’enregistrement est refusé et affiche les erreurs', async () => {
    const fixture = await open();
    const popup = { location: { href: '' }, close: vi.fn(), opener: {} };
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    enter(fixture, 'field-highlightedWord-fr', 'absent');

    await click(fixture, 'button-preview');
    http.expectOne('/api/admin/hero').flush(
      {
        errors: [
          { field: 'highlightedWord.fr', message: 'Doit apparaître tel quel dans le titre' },
        ],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await wait(fixture);

    http.expectNone('/api/admin/hero/preview?lang=fr');
    expect(popup.close).toHaveBeenCalled();
    expect(popup.location.href).toBe('');
  });

  it('affiche chaque erreur de validation à côté de son champ, sans perdre la saisie', async () => {
    const fixture = await open();
    enter(fixture, 'field-highlightedWord-fr', 'absent');
    enter(fixture, 'field-intro-ar', 'نص');

    await submit(fixture);
    http.expectOne('/api/admin/hero').flush(
      {
        errors: [
          { field: 'highlightedWord.fr', message: 'Doit apparaître tel quel dans le titre' },
          { field: 'intro.ar', message: '220 caractères au plus' },
        ],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await wait(fixture);

    const errorWord = root(fixture).querySelector('#field-highlightedWord-fr-error') as HTMLElement;
    expect(errorWord.textContent).toContain('Doit apparaître tel quel dans le titre');
    expect(errorWord.getAttribute('role')).toBeNull(); // une seule annonce : la région globale
    expect(root(fixture).querySelector('#field-intro-ar-error')?.textContent).toContain(
      '220 caractères au plus',
    );
    expect(field(fixture, 'field-highlightedWord-fr').getAttribute('aria-invalid')).toBe('true');
    expect(field(fixture, 'field-highlightedWord-fr').value).toBe('absent'); // la saisie n'est pas perdue
    expect(field(fixture, 'field-intro-ar').value).toBe('نص');
  });

  it('signale un conflit de version avec l’auteur, sans perdre la saisie', async () => {
    const fixture = await open();
    enter(fixture, 'field-title-fr', 'Ma saisie');

    await submit(fixture);
    http.expectOne('/api/admin/hero').flush(
      {
        detail: 'Une autre personne a modifié l’accroche. Rechargez la page.',
        updatedBy: 'Salou Camara',
        updatedAt: '2026-10-09T10:00:00Z',
      },
      { status: 409, statusText: 'Conflict' },
    );
    await wait(fixture);

    const text = root(fixture).textContent ?? '';
    expect(text).toContain('Une autre personne a modifié l’accroche. Rechargez la page.');
    expect(text).toContain('Dernière modification par Salou Camara');
    expect(field(fixture, 'field-title-fr').value).toBe('Ma saisie');
    expect(button(fixture, 'button-reload')).not.toBeNull();
  });

  it('« Recharger la page » relit la version serveur et restaure la saisie avec un avertissement', async () => {
    const fixture = await open();
    enter(fixture, 'field-title-fr', 'Ma saisie');
    await submit(fixture);
    http
      .expectOne('/api/admin/hero')
      .flush(
        { detail: 'Conflit', updatedBy: 'Salou Camara', updatedAt: '2026-10-09T10:00:00Z' },
        { status: 409, statusText: 'Conflict' },
      );
    await wait(fixture);

    await click(fixture, 'button-reload');
    http.expectOne('/api/admin/hero').flush(
      hero({
        version: 5,
        updatedBy: 'Salou Camara',
        working: working({ title: { fr: 'Titre de Salou', ar: null } }),
      }),
    );
    await wait(fixture);

    expect(field(fixture, 'field-title-fr').value).toBe('Ma saisie');
    expect(root(fixture).textContent).toContain('a été modifiée par Salou Camara depuis');
  });

  it('publie : enregistre d’abord une saisie modifiée, puis publie', async () => {
    const fixture = await open();
    enter(fixture, 'field-title-fr', 'Titre à publier');

    await click(fixture, 'button-publish');
    const save = http.expectOne('/api/admin/hero');
    expect(save.request.method).toBe('PUT');
    save.flush(
      hero({
        version: 4,
        working: working({ title: { fr: 'Titre à publier', ar: 'لنساعد' } }),
      }),
    );
    await wait(fixture);
    const publication = http.expectOne('/api/admin/hero/publish');
    expect(publication.request.method).toBe('POST');
    expect(publication.request.body).toEqual({ version: 4 });
    publication.flush({
      hero: hero({
        version: 5,
        status: 'PUBLISHED',
        working: working({ title: { fr: 'Titre à publier', ar: 'لنساعد' } }),
      }),
      warnings: [],
    });
    await wait(fixture);

    expect(root(fixture).textContent).toContain('Page d’accueil publiée en français et en arabe');
  });

  it('publie sans enregistrer quand rien n’a changé', async () => {
    const fixture = await open(hero({ status: 'PUBLISHED_MODIFIED' }));

    await click(fixture, 'button-publish');
    await wait(fixture);
    http.expectOne('/api/admin/hero/publish').flush({
      hero: hero({ version: 4, status: 'PUBLISHED' }),
      warnings: [],
    });
    await wait(fixture);

    expect(root(fixture).textContent).toContain('Page d’accueil publiée');
  });

  it('refuse une publication incomplète et montre les champs manquants', async () => {
    const fixture = await open(hero({ working: working({ title: EMPTY }) }));

    await click(fixture, 'button-publish');
    await wait(fixture);
    http
      .expectOne('/api/admin/hero/publish')
      .flush(
        { errors: [{ field: 'title.fr', message: 'À renseigner pour publier' }] },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    await wait(fixture);

    expect(root(fixture).querySelector('#field-title-fr-error')?.textContent).toContain(
      'À renseigner pour publier',
    );
    expect(root(fixture).textContent).toContain(
      'La publication est refusée : complétez les champs indiqués.',
    );
    expect(root(fixture).textContent).not.toContain('rien n’a été enregistré');
  });

  it('garde la saisie en cours dans sessionStorage et la restaure au rechargement (R-13)', async () => {
    const fixture = await open();
    enter(fixture, 'field-title-fr', 'Saisie non enregistrée');
    expect(draftLocal.read()?.version).toBe(3);
    TestBed.resetTestingModule();

    const fresh = await open();

    expect(field(fresh, 'field-title-fr').value).toBe('Saisie non enregistrée');
    expect(root(fresh).textContent).toContain('Votre saisie non enregistrée a été restaurée.');
  });

  it('efface la saisie gardée quand elle redevient identique à la version serveur', async () => {
    const fixture = await open();
    enter(fixture, 'field-title-fr', 'Autre');
    expect(draftLocal.read()).not.toBeNull();

    enter(fixture, 'field-title-fr', 'Aidons chaque élève à réussir');

    expect(draftLocal.read()).toBeNull();
  });

  it('charge la photo choisie et l’affiche dans le sélecteur (US3-1)', async () => {
    const fixture = await open(hero({ working: working({ photoId: 'p1' }) }));

    const selector = fixture.debugElement.query(By.directive(MediaPicker))
      .componentInstance as MediaPicker;
    expect(selector.media()?.id).toBe('p1');
    expect(
      root(fixture).querySelector('[data-testid=photo-main] img')?.getAttribute('src'),
    ).toContain('p1');
    expect(root(fixture).textContent).toContain('Photo principale');
    expect(root(fixture).textContent).toContain('Commune aux deux langues.');
  });

  it('enregistre la photo choisie avec la saisie', async () => {
    const fixture = await open();
    const selector = fixture.debugElement.query(By.directive(MediaPicker))
      .componentInstance as MediaPicker;

    selector.media.set(media('p2'));
    fixture.detectChanges();
    await submit(fixture);

    const httpRequest = http.expectOne('/api/admin/hero');
    expect(httpRequest.request.body.photoId).toBe('p2');
    httpRequest.flush(hero({ version: 4, working: working({ photoId: 'p2' }) }));
    await wait(fixture);
    expect(root(fixture).textContent).toContain('Brouillon enregistré');
  });

  it('garde le choix de la photo dans la saisie non enregistrée (R-13)', async () => {
    const fixture = await open();
    const selector = fixture.debugElement.query(By.directive(MediaPicker))
      .componentInstance as MediaPicker;

    selector.media.set(media('p2'));
    fixture.detectChanges();

    expect(draftLocal.read()?.input.photoId).toBe('p2');
  });

  it('affiche l’erreur de photo envoyée par l’API sous le bloc photo (US3-2)', async () => {
    const fixture = await open(hero({ working: working({ photoId: 'p1' }) }));

    await click(fixture, 'button-publish');
    await wait(fixture);
    http
      .expectOne('/api/admin/hero/publish')
      .flush(
        { errors: [{ field: 'photoId', message: 'Description arabe manquante' }] },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    await wait(fixture);

    expect(root(fixture).querySelector('#error-photoId')?.textContent).toContain(
      'Description arabe manquante',
    );
    expect(root(fixture).querySelector('#error-photoId')?.getAttribute('role')).toBe('alert');
  });

  it('avertit que la description et le recadrage de la photo en ligne s’appliquent tout de suite (FR-018)', async () => {
    const online = await open(
      hero({ status: 'PUBLISHED', publishedPhotoId: 'p1', working: working({ photoId: 'p1' }) }),
    );

    const note = root(online).querySelector('#warning-photo-en-line');
    expect(note?.getAttribute('role')).toBe('note');
    expect(note?.textContent).toContain('Cette photo est en ligne');
    expect(note?.textContent).toContain('s’appliquent tout de suite, sans publication');
  });

  it('n’avertit pas pour une photo qui n’est pas encore en ligne, ni sans photo', async () => {
    const other = await open(
      hero({
        status: 'PUBLISHED_MODIFIED',
        publishedPhotoId: 'p1',
        working: working({ photoId: 'p2' }),
      }),
    );
    expect(root(other).querySelector('#warning-photo-en-line')).toBeNull();

    TestBed.resetTestingModule();
    const withoutPhoto = await open(hero());
    expect(root(withoutPhoto).querySelector('#warning-photo-en-line')).toBeNull();
  });

  it('l’avertissement disparaît quand on choisit une autre photo', async () => {
    const fixture = await open(
      hero({ status: 'PUBLISHED', publishedPhotoId: 'p1', working: working({ photoId: 'p1' }) }),
    );
    expect(root(fixture).querySelector('#warning-photo-en-line')).not.toBeNull();
    const selector = fixture.debugElement.query(By.directive(MediaPicker))
      .componentInstance as MediaPicker;

    selector.media.set(media('p2'));
    fixture.detectChanges();

    expect(root(fixture).querySelector('#warning-photo-en-line')).toBeNull();
  });

  it('attend les enregistrements du sélecteur avant de publier, de prévisualiser et d’enregistrer', async () => {
    const fixture = await open(hero({ status: 'PUBLISHED_MODIFIED' }));
    const selector = fixture.debugElement.query(By.directive(MediaPicker))
      .componentInstance as MediaPicker;
    const order: string[] = [];
    let finish!: () => void;
    vi.spyOn(selector, 'finish').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          order.push('sélecteur en cours');
          finish = () => {
            order.push('sélecteur terminé');
            resolve();
          };
        }),
    );

    await click(fixture, 'button-publish');
    await wait(fixture);
    http.expectNone('/api/admin/hero/publish'); // la publication attend la fin du sélecteur
    finish();
    await wait(fixture);

    const publication = http.expectOne('/api/admin/hero/publish');
    order.push('publication');
    publication.flush({ hero: hero({ version: 4, status: 'PUBLISHED' }), warnings: [] });
    await wait(fixture);
    expect(order).toEqual(['sélecteur en cours', 'sélecteur terminé', 'publication']);
  });

  describe('état de l’accroche (US4)', () => {
    const text = (f: ComponentFixture<unknown>, id: string) =>
      root(f).querySelector(`#${id}`)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;

    it('affiche l’encadré « repères » tant que l’accroche n’a jamais été publiée, puis plus après (US4-7)', async () => {
      const fixture = await open(hero({ status: 'DRAFT', publishedAt: null }));
      const framed = root(fixture).querySelector('#framed-placeholders');
      expect(framed?.textContent).toContain(
        'Le site affiche encore des repères à la place de l’accroche : renseignez-la puis publiez',
      );
      expect(framed?.getAttribute('role')).toBe('note');

      TestBed.resetTestingModule();
      const published = await open(
        hero({ status: 'PUBLISHED', publishedAt: '2026-10-09T10:00:00Z', publishedBy: 'Aïssata' }),
      );
      expect(root(published).querySelector('#framed-placeholders')).toBeNull();
    });

    it('affiche chaque état avec son libellé (US4-1 à US4-3)', async () => {
      TestBed.resetTestingModule();
      expect(text(await open(hero({ status: 'DRAFT' })), 'badge-status')).toBe('Brouillon');
      TestBed.resetTestingModule();
      expect(text(await open(hero({ status: 'PUBLISHED' })), 'badge-status')).toBe('Publié');
      TestBed.resetTestingModule();
      expect(text(await open(hero({ status: 'PUBLISHED_MODIFIED' })), 'badge-status')).toBe(
        'Modifications non publiées',
      );
    });

    it('affiche l’auteur et la date de la dernière modification (US4-4)', async () => {
      const fixture = await open(
        hero({
          status: 'PUBLISHED_MODIFIED',
          updatedBy: 'Aïssata Diallo',
          updatedAt: '2026-10-09T10:05:00Z',
        }),
      );

      const line = text(fixture, 'line-modification')!;
      expect(line).toContain('Modifié par Aïssata Diallo le 9 octobre 2026');
      expect(line).not.toContain('@');
    });

    it('dit qu’aucune modification n’a été enregistrée quand l’accroche est vierge', async () => {
      const fixture = await open(hero({ updatedBy: null, updatedAt: null }));

      expect(text(fixture, 'line-modification')).toBe('Aucune modification enregistrée.');
    });

    it('affiche la complétude de l’arabe', async () => {
      const incomplete = await open(
        hero({ emptyArFields: ['intro'], arCompleteness: { filled: 3, total: 4 } }),
      );
      expect(text(incomplete, 'badge-arabic')).toBe('AR incomplet · 3 / 4 champs');

      TestBed.resetTestingModule();
      const complete = await open(hero({ arCompleteness: { filled: 4, total: 4 } }));
      expect(text(complete, 'badge-arabic')).toBe('AR complet');

      TestBed.resetTestingModule();
      const blank = await open(hero({ arCompleteness: { filled: 0, total: 0 } }));
      expect(root(blank).querySelector('#badge-arabic')).toBeNull();
    });

    it('demande confirmation avant de publier avec des champs arabes vides, et les liste (US4-5)', async () => {
      const fixture = await open(
        hero({
          status: 'PUBLISHED_MODIFIED',
          emptyArFields: ['intro', 'button1'],
          working: working({ photoId: 'p1' }),
          arCompleteness: { filled: 2, total: 4 },
        }),
      );

      await click(fixture, 'button-publish');

      http.expectNone('/api/admin/hero/publish'); // rien n'est publié avant la confirmation
      const dialog = root(fixture).querySelector('#confirmation-arabic') as HTMLDialogElement;
      expect(dialog.hasAttribute('open')).toBe(true);
      expect(dialog.getAttribute('aria-labelledby')).toBe('confirmation-arabic-title');
      const list = [...dialog.querySelectorAll('li')].map((li) => li.textContent?.trim());
      expect(list).toEqual(['Texte d’introduction', 'Bouton principal']);
      expect(document.activeElement?.id).toBe('button-publish-when-same');
    });

    it('« Publier quand même » publie malgré l’arabe incomplet', async () => {
      const fixture = await open(
        hero({
          status: 'PUBLISHED_MODIFIED',
          emptyArFields: ['intro'],
          working: working({ photoId: 'p1' }),
        }),
      );
      await click(fixture, 'button-publish');

      await click(fixture, 'button-publish-when-same');

      const publication = http.expectOne('/api/admin/hero/publish');
      publication.flush({
        hero: hero({ version: 4, status: 'PUBLISHED', publishedAt: '2026-10-09T10:00:00Z' }),
        warnings: [
          { field: 'intro', message: 'Version arabe incomplète : « Texte d’introduction »' },
        ],
      });
      await wait(fixture);
      expect(root(fixture).textContent).toContain('Page d’accueil publiée');
      expect(root(fixture).textContent).toContain('Version arabe incomplète');
      expect(
        (root(fixture).querySelector('#confirmation-arabic') as HTMLDialogElement).hasAttribute(
          'open',
        ),
      ).toBe(false);
    });

    it('« Compléter l’arabe » ferme la confirmation et ramène sur le premier champ arabe vide', async () => {
      const fixture = await open(
        hero({
          status: 'PUBLISHED_MODIFIED',
          emptyArFields: ['intro', 'button1'],
          working: working({ photoId: 'p1' }),
        }),
      );
      await click(fixture, 'button-publish');

      await click(fixture, 'button-complete-arabic');
      await wait(fixture);

      http.expectNone('/api/admin/hero/publish');
      expect(
        (root(fixture).querySelector('#confirmation-arabic') as HTMLDialogElement).hasAttribute(
          'open',
        ),
      ).toBe(false);
      expect(root(fixture).querySelector('#tab-ar')?.getAttribute('aria-selected')).toBe('true');
      expect(document.activeElement?.id).toBe('field-intro-ar');
    });

    it('ne demande aucune confirmation quand l’arabe est complet', async () => {
      const fixture = await open(
        hero({
          status: 'PUBLISHED_MODIFIED',
          emptyArFields: [],
          working: working({ photoId: 'p1' }),
        }),
      );

      await click(fixture, 'button-publish');

      http.expectOne('/api/admin/hero/publish').flush({
        hero: hero({ version: 4, status: 'PUBLISHED' }),
        warnings: [],
      });
      await wait(fixture);
      expect(
        (root(fixture).querySelector('#confirmation-arabic') as HTMLDialogElement).hasAttribute(
          'open',
        ),
      ).toBe(false);
    });

    it('sans photo, la publication part directement : l’API dit ce qui manque, sans confirmation d’arabe', async () => {
      const fixture = await open(hero({ status: 'DRAFT', emptyArFields: ['intro'] }));

      await click(fixture, 'button-publish');

      http.expectOne('/api/admin/hero/publish').flush(
        {
          status: 422,
          errors: [{ field: 'photoId', message: 'Choisissez une photo pour publier' }],
        },
        { status: 422, statusText: 'Unprocessable Content' },
      );
      await wait(fixture);
      expect(root(fixture).querySelector('#error-photoId')?.textContent).toContain(
        'Choisissez une photo pour publier',
      );
      expect(
        (root(fixture).querySelector('#confirmation-arabic') as HTMLDialogElement).hasAttribute(
          'open',
        ),
      ).toBe(false);
    });

    it('rend le focus au bouton « Publier » quand la confirmation est fermée par Échap', async () => {
      const fixture = await open(
        hero({
          status: 'PUBLISHED_MODIFIED',
          emptyArFields: ['intro'],
          working: working({ photoId: 'p1' }),
        }),
      );
      await click(fixture, 'button-publish');
      const dialog = root(fixture).querySelector('#confirmation-arabic') as HTMLDialogElement;

      dialog.dispatchEvent(new Event('close')); // Échap : le navigateur ferme le dialogue puis envoie « close »
      await wait(fixture);

      expect(document.activeElement?.id).toBe('button-publish');
    });
  });

  describe('accessibilité au clavier', () => {
    const key = (f: ComponentFixture<unknown>, key: string) =>
      root(f)
        .querySelector('[role="tablist"]')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: key, bubbles: true, cancelable: true }));
    const selected = (f: ComponentFixture<unknown>) =>
      root(f).querySelector('[role="tab"][aria-selected="true"]')?.id;

    it('les onglets de langue se parcourent aux flèches, Début et Fin, le focus suivant la sélection', async () => {
      const fixture = await open();
      expect(selected(fixture)).toBe('tab-fr');

      key(fixture, 'ArrowRight');
      await wait(fixture);
      expect(selected(fixture)).toBe('tab-ar');
      expect(document.activeElement?.id).toBe('tab-ar');

      key(fixture, 'ArrowRight'); // retour au premier
      await wait(fixture);
      expect(selected(fixture)).toBe('tab-fr');

      key(fixture, 'ArrowLeft'); // et en arrière
      await wait(fixture);
      expect(selected(fixture)).toBe('tab-ar');

      key(fixture, 'Home');
      await wait(fixture);
      expect(selected(fixture)).toBe('tab-fr');

      key(fixture, 'End');
      await wait(fixture);
      expect(selected(fixture)).toBe('tab-ar');
      expect(document.activeElement?.id).toBe('tab-ar');
    });

    it('une autre touche ne change rien', async () => {
      const fixture = await open();

      key(fixture, 'a');
      await wait(fixture);

      expect(selected(fixture)).toBe('tab-fr');
    });

    it('l’onglet arabe est lu avec la voix arabe', async () => {
      const fixture = await open();

      expect(root(fixture).querySelector('#tab-ar')?.getAttribute('lang')).toBe('ar');
      expect(root(fixture).querySelector('#tab-fr')?.getAttribute('lang')).toBe('fr');
    });

    it('la barre d’actions vient après le formulaire : les champs se tabulent avant les boutons', async () => {
      const fixture = await open();
      const form = root(fixture).querySelector('#form-hero')!;
      const bar = root(fixture).querySelector(
        '[role="group"][aria-label="Actions sur l’accroche"]',
      )!;

      expect(form.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('les panneaux de langue sont des onglets sous 1024 px', async () => {
      const fixture = await open();

      expect(root(fixture).querySelector('#panel-fr')?.getAttribute('role')).toBe('tabpanel');
      expect(root(fixture).querySelector('#panel-fr')?.getAttribute('aria-labelledby')).toBe(
        'tab-fr',
      );
    });
  });

  it('est accessible', async () => {
    const fixture = await open();
    await verifyAccessibility(root(fixture));
  });

  describe('sur ordinateur (planche BO-PC-Page)', () => {
    beforeEach(() =>
      vi.stubGlobal('matchMedia', () => ({
        matches: true,
        media: '(min-width: 64rem)',
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        // API ancienne, encore utilisée par `BreakpointObserver` du CDK.
        addListener: () => undefined,
        removeListener: () => undefined,
      })),
    );
    afterEach(() => vi.unstubAllGlobals());

    const published = () => hero({ status: 'PUBLISHED', publishedAt: '2026-10-09T10:00:00Z' });
    const preview = (f: ComponentFixture<unknown>) =>
      (f.nativeElement as HTMLElement).querySelector('[data-testid="live-preview"]')!;
    const by = (f: ComponentFixture<unknown>, id: string) =>
      (f.nativeElement as HTMLElement).querySelector(`#${id}`) as HTMLInputElement;

    async function type(f: ComponentFixture<unknown>, id: string, value: string) {
      by(f, id).value = value;
      by(f, id).dispatchEvent(new Event('input'));
      await wait(f);
    }

    it('l’aperçu suit la saisie et la langue, le mot en valeur en or', async () => {
      const fixture = await open();

      await type(fixture, 'field-title-fr', 'Ensemble pour réussir');
      expect(preview(fixture).textContent).toContain('Ensemble pour réussir');
      expect(preview(fixture).querySelector('.text-gold')?.textContent).toBe('réussir');

      by(fixture, 'tab-ar').click();
      await wait(fixture);
      expect(preview(fixture).textContent).toContain('لنساعد');
      expect(by(fixture, 'field-title-fr')).toBeNull();
    });

    it('mot en or absent du titre : « Publier » grisé avec sa raison', async () => {
      const fixture = await open();

      await type(fixture, 'field-highlightedWord-fr', 'absent');

      expect(by(fixture, 'hero-blocked').textContent).toContain(
        'Le mot en or manque dans le titre',
      );
      expect(by(fixture, 'button-publish').getAttribute('aria-disabled')).toBe('true');
      by(fixture, 'button-publish').click();
      http.expectNone('/api/admin/hero/publish');
    });

    it('introduction de plus de 220 caractères : « Publier » grisé', async () => {
      const fixture = await open();

      await type(fixture, 'field-intro-fr', 'a'.repeat(221));

      expect(by(fixture, 'hero-blocked').textContent).toContain('Texte d’introduction trop long');
      expect(by(fixture, 'counter-intro').textContent).toContain('221 / 220');
    });

    it('« Aucune modification », puis « Annuler » revient à la version enregistrée', async () => {
      const fixture = await open(published());
      expect(by(fixture, 'hero-blocked').textContent).toContain('Aucune modification');

      await type(fixture, 'field-button1-fr', 'Donner');
      expect(by(fixture, 'hero-blocked')).toBeNull();
      by(fixture, 'button-cancel').click();
      await wait(fixture);

      expect(by(fixture, 'field-button1-fr').value).toBe('Faire un don');
    });

    it('passe axe (WCAG 2.2 AA)', async () => {
      const fixture = await open();

      await verifyAccessibility(fixture.nativeElement);
    });
  });
});
