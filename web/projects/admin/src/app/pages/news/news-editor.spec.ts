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
});
