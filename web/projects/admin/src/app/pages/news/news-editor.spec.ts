import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { wait } from '../cash/cash.testing';
import { NewsEditor } from './news-editor';
import { NewsAdmin } from './news.models';

/**
 * Éditeur d'actualité (SPEC 010.2 : bouton principal, raisons, aperçu direct), confirmations ouvertes sur le bouton qui
 * ne change rien (SPEC 027, FR-005) et chargement en échec.
 */
describe('NewsEditor', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<NewsEditor>;

  function news(over: Partial<NewsAdmin>): NewsAdmin {
    return {
      id: 'n1',
      version: 1,
      status: 'PUBLISHED',
      slug: 'actualite-de-test',
      slugLocked: true,
      hasDraft: false,
      working: {
        coverId: null,
        displayDate: '2026-08-24',
        title: { fr: 'Actualité de test', ar: null },
        summary: { fr: 'Résumé', ar: null },
        body: { fr: 'Texte', ar: null },
      },
      cover: null,
      scheduledFor: null,
      publishedAt: '2026-08-24T09:00:00Z',
      author: null,
      updatedBy: null,
      updatedAt: null,
      emptyArFields: [],
      ...over,
    };
  }

  /** Ouvre l'éditeur sans répondre à la lecture de l'actualité. */
  async function start() {
    await TestBed.configureTestingModule({
      imports: [NewsEditor],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NewsEditor);
    fixture.componentRef.setInput('id', 'n1');
    fixture.detectChanges();
    await wait(fixture);
  }

  async function open(value: NewsAdmin) {
    await start();
    http.expectOne('/api/admin/news/n1').flush(value);
    await wait(fixture);
  }

  const button = (id: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(`#${id}`)!;

  it('dépublier : focus sur « Annuler », rien n’est retiré du site', async () => {
    await open(news({}));
    button('button-unpublish').click();
    await wait(fixture);
    expect(document.activeElement?.id).toBe('button-unpublish-cancel');
    button('button-unpublish-cancel').click();
    await wait(fixture);
    http.expectNone('/api/admin/news/n1/unpublish');
  });

  it('aucun formulaire tant que l’actualité n’est pas chargée ; « Réessayer » après un échec (SPEC 010)', async () => {
    await start();
    document.body.appendChild(fixture.nativeElement);
    expect(button('form-news')).toBeNull();
    const fail = () =>
      http
        .expectOne('/api/admin/news/n1')
        .flush({}, { status: 503, statusText: 'Service Unavailable' });
    fail();
    await wait(fixture);
    expect(button('form-news')).toBeNull();
    expect(button('button-publish')).toBeNull();

    button('button-retry').click();
    await wait(fixture);
    fail();
    await wait(fixture);
    expect(document.activeElement?.id).toBe('button-retry');

    button('button-retry').click();
    await wait(fixture);
    http.expectOne('/api/admin/news/n1').flush(news({}));
    await wait(fixture);
    expect(button('button-retry')).toBeNull();
    expect(button('button-publish')).not.toBeNull();
    expect(document.activeElement?.id).toBe('news-editor-heading');
  });

  it('une autre actualité en échec : le contenu de la précédente ne reste pas affiché (SPEC 010)', async () => {
    await open(news({}));
    fixture.componentRef.setInput('id', 'n2');
    await wait(fixture);
    http
      .expectOne('/api/admin/news/n2')
      .flush({}, { status: 503, statusText: 'Service Unavailable' });
    await wait(fixture);
    expect(button('form-news')).toBeNull();
    expect(button('button-retry')).not.toBeNull();
  });

  it('supprimer un brouillon : focus sur « Annuler », rien n’est supprimé', async () => {
    await open(news({ status: 'DRAFT', publishedAt: null, slugLocked: false }));
    button('button-delete').click();
    await wait(fixture);
    expect(document.activeElement?.id).toBe('button-delete-cancel');
    button('button-delete-cancel').click();
    await wait(fixture);
    http.expectNone({ method: 'DELETE', url: '/api/admin/news/n1' });
  });

  const element = () => fixture.nativeElement as HTMLElement;
  const text = (id: string) => element().querySelector(`#${id}`)?.textContent?.trim() ?? null;

  async function type(id: string, value: string) {
    const field = element().querySelector<HTMLInputElement>(`#${id}`)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await wait(fixture);
  }

  async function chooseStatus(mode: string) {
    button(`news-mode-${mode}`).click();
    await wait(fixture);
  }

  const draft = (over: Partial<NewsAdmin> = {}) =>
    news({ status: 'DRAFT', publishedAt: null, slugLocked: false, ...over });

  it('rien de changé : « Enregistrer » bloqué avec « Aucune modification », et il n’envoie rien (US1-5)', async () => {
    await open(draft());
    expect(text('button-publish')).toBe('Enregistrer');
    expect(text('button-reason')).toBe('Aucune modification');
    expect(button('button-publish').getAttribute('aria-disabled')).toBe('true');
    button('button-publish').click();
    await wait(fixture);
    http.expectNone({ method: 'PUT', url: '/api/admin/news/n1' });
  });

  it('brouillon : un titre suffit, la carte suit la saisie et l’enregistrement le dit (US1-1, US1-2)', async () => {
    await open(draft());
    await type('news-title-fr', 'Nouveau titre');
    expect(element().querySelector('#news-card-preview h3')!.textContent).toContain(
      'Nouveau titre',
    );
    expect(text('button-reason')).toBe('');
    button('button-publish').click();
    await wait(fixture);
    http.expectOne({ method: 'PUT', url: '/api/admin/news/n1' }).flush(draft({ version: 2 }));
    await wait(fixture);
    expect(text('news-message')).toBe('Brouillon enregistré');
  });

  it('publier sans français complet puis sans photo : la raison est écrite (US1-3)', async () => {
    await open(draft());
    await type('news-summary-fr', '');
    await chooseStatus('PUBLISHED');
    expect(text('button-publish')).toBe('Publier');
    expect(text('button-reason')).toBe('Français incomplet');
    await type('news-summary-fr', 'Résumé');
    expect(text('button-reason')).toBe('Photo manquante');
    await type('news-title-fr', '');
    expect(text('button-reason')).toBe('Titre manquant');
  });

  it('arabe incomplet : avertissement pour « Programmé » et « Publié », pas pour « Brouillon » (US1-4)', async () => {
    await open(draft());
    expect(element().querySelector('#news-arabic')).toBeNull();
    await chooseStatus('SCHEDULED');
    expect(text('news-arabic')).toBe('La version arabe est incomplète : elle ne sera pas publiée.');
    expect(text('button-publish')).toBe('Programmer');
    expect(element().querySelector('#news-scheduled')).not.toBeNull();
    expect(element().querySelector('#news-date')).toBeNull();
  });

  it('en ligne, un brouillon enregistré ne retire rien du site (FR-008)', async () => {
    await open(news({}));
    await chooseStatus('DRAFT');
    expect(text('button-reason')).toBe('Aucune modification');
    await type('news-title-fr', 'Corrigé');
    button('button-publish').click();
    await wait(fixture);
    http
      .expectOne({ method: 'PUT', url: '/api/admin/news/n1' })
      .flush(news({ status: 'PUBLISHED_MODIFIED', hasDraft: true, version: 2 }));
    await wait(fixture);
    http.expectNone('/api/admin/news/n1/unpublish');
    expect(text('news-message')).toBe('Brouillon enregistré');
    expect(button('button-discard')).not.toBeNull();
  });

  it('« Aperçu » montre l’article saisi sans rien enregistrer (US1-6)', async () => {
    await open(draft());
    await type('news-title-fr', 'En cours de saisie');
    button('button-preview').click();
    await wait(fixture);
    http.expectOne('/api/admin/news/preview-body').flush({ html: '<p>Corps rendu</p>' });
    await wait(fixture);
    http.expectOne('/api/admin/news/n1/share-preview?lang=fr').flush({
      title: 'Actualité de test',
      description: 'Résumé',
      url: 'https://example.test/fr/actualites/actualite-de-test',
      image: null,
    });
    await wait(fixture);
    expect(text('news-preview-article')).toContain('En cours de saisie');
    expect(text('body-preview')).toBe('Corps rendu');
    http.expectNone({ method: 'PUT', url: '/api/admin/news/n1' });
  });

  it('quitter avec une saisie non enregistrée est signalé à la garde (cas limite)', async () => {
    await open(draft());
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    await type('news-title-fr', 'Autre');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
  });

  const COVERED = {
    coverId: 'm1',
    displayDate: '2026-08-24',
    title: { fr: 'Actualité de test', ar: null },
    summary: { fr: 'Résumé', ar: null },
    body: { fr: 'Texte', ar: null },
  };

  /** Ouvre une actualité qui a sa photo, dont la lecture est refusée : seule sa présence compte ici. */
  async function openCovered(over: Partial<NewsAdmin>) {
    await open(news({ working: COVERED, ...over }));
    http.expectOne('/api/admin/media/m1').flush({}, { status: 404, statusText: 'Not Found' });
    await wait(fixture);
  }

  /** À partir de 1024 px (jsdom n'a pas `matchMedia`). */
  function onDesktop() {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
    }));
  }

  afterEach(() => vi.unstubAllGlobals());

  const put = () => http.expectOne({ method: 'PUT', url: '/api/admin/news/n1' });
  const act = (action: string) =>
    http.expectOne({ method: 'POST', url: `/api/admin/news/n1/${action}` });

  async function press(id: string) {
    button(id).click();
    await wait(fixture);
  }

  it('programmer : la saisie est enregistrée puis programmée (US2-1)', async () => {
    await openCovered({ status: 'DRAFT', publishedAt: null, slugLocked: false });
    await chooseStatus('SCHEDULED');
    await type('news-scheduled', '2030-01-15T09:00');
    await press('button-publish');
    put().flush(news({ working: COVERED, status: 'DRAFT', version: 2 }));
    await wait(fixture);
    const request = act('schedule');
    expect(request.request.body.version).toBe(2);
    request.flush(
      news({
        working: COVERED,
        status: 'SCHEDULED',
        scheduledFor: '2030-01-15T09:00:00Z',
        version: 3,
      }),
    );
    await wait(fixture);
    expect(text('news-message')).toBe('Publication programmée');
  });

  it('« Programmé » sans date : rien n’est envoyé (US2-1)', async () => {
    await openCovered({ status: 'DRAFT', publishedAt: null, slugLocked: false });
    await chooseStatus('SCHEDULED');
    await press('button-publish');
    http.expectNone({ method: 'PUT', url: '/api/admin/news/n1' });
    expect(text('news-scheduled-error')).toBe(
      'La date et l’heure de publication sont obligatoires',
    );
  });

  it('programmée remise en brouillon : la programmation est annulée puis la saisie enregistrée (US2-5)', async () => {
    await openCovered({
      status: 'SCHEDULED',
      scheduledFor: '2030-01-15T09:00:00Z',
      publishedAt: null,
    });
    await chooseStatus('DRAFT');
    await press('button-publish');
    act('unschedule').flush(news({ working: COVERED, status: 'DRAFT', version: 2 }));
    await wait(fixture);
    const request = put();
    expect(request.request.body.version).toBe(2);
    request.flush(news({ working: COVERED, status: 'DRAFT', version: 3 }));
    await wait(fixture);
    expect(text('news-message')).toBe('Brouillon enregistré');
  });

  it('sur ordinateur, « Enregistrer le brouillon » (US2-2)', async () => {
    onDesktop();
    await open(draft());
    expect(text('button-publish')).toBe('Enregistrer le brouillon');
  });

  it('sur ordinateur, une actualité en ligne propose « Publier les modifications » (US2-3)', async () => {
    onDesktop();
    await openCovered({ status: 'PUBLISHED_MODIFIED', hasDraft: true });
    expect(text('button-publish')).toBe('Publier les modifications');
    await press('button-publish');
    put().flush(news({ working: COVERED, status: 'PUBLISHED_MODIFIED', version: 2 }));
    await wait(fixture);
    act('publish').flush(news({ working: COVERED, version: 3 }));
    await wait(fixture);
    expect(text('news-message')).toBe('Actualité publiée');
  });

  it('dépublier avec une saisie refusée : retirée d’abord, la saisie reste et l’erreur s’affiche', async () => {
    await open(news({}));
    await type('news-title-fr', '');
    await press('button-unpublish');
    await press('button-unpublish-confirm');
    act('unpublish').flush(news({ status: 'DRAFT', version: 2 }));
    await wait(fixture);
    const request = put();
    expect(request.request.body.version).toBe(2);
    request.flush(
      { errors: [{ field: 'title.fr', message: 'Le titre français est obligatoire' }] },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await wait(fixture);
    expect(element().querySelector<HTMLTextAreaElement>('#news-title-fr')!.value).toBe('');
    expect(text('news-message')).toContain('retirée du site');
    expect(element().querySelector('#news-error')).not.toBeNull();
    expect(button('news-mode-DRAFT').getAttribute('aria-checked')).toBe('true');
  });

  it('arrivée depuis « Publier » du tableau : quitter sans rien saisir ne demande rien (US3-2)', async () => {
    history.replaceState({ publish: true }, '');
    await open(draft());
    expect(text('button-reason')).toBe('Photo manquante');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it('en ligne, « Programmé » est désactivé et la raison est écrite ; les textes portent leur langue', async () => {
    await open(news({}));
    expect(button('news-mode-SCHEDULED').getAttribute('aria-disabled')).toBe('true');
    expect(text('news-mode-help')).toBe('Une actualité en ligne ne se programme pas.');
    button('news-tab-ar').click();
    await wait(fixture);
    expect(element().querySelector('#news-panel')!.getAttribute('lang')).toBe('ar');
    expect(button('news-cover-choose')).not.toBeNull();
  });

  it('planche du téléphone : le titre suit l’image, sans pastille, aide ni compteur ; la photo se détaille après « Texte »', async () => {
    await openCovered({});
    const order = [...element().querySelectorAll('[id]')].map((el) => el.id);
    expect(order.indexOf('news-cover-choose')).toBeLessThan(order.indexOf('news-title-fr'));
    expect(order.indexOf('news-body-fr')).toBeLessThan(order.indexOf('news-photo-details'));
    expect(element().querySelector('#news-photo-details #news-cover-help')).not.toBeNull();
    expect(element().querySelector('#badge-status')).toBeNull();
    expect(element().querySelector('#news-title-fr-counter')).toBeNull();
    expect(element().querySelector('#news-body-help-fr')).toBeNull();
  });
});
