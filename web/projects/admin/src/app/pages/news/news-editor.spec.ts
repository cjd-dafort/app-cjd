import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { wait } from '../cash/cash.testing';
import { NewsEditor } from './news-editor';
import { NewsAdmin } from './news.models';

/** Confirmations de l'éditeur d'actualité (SPEC 027, FR-005) : elles s'ouvrent sur le bouton qui ne change rien. */
describe('NewsEditor (confirmations)', () => {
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

  async function open(value: NewsAdmin) {
    await TestBed.configureTestingModule({
      imports: [NewsEditor],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NewsEditor);
    fixture.componentRef.setInput('id', 'n1');
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/news/n1').flush(value);
    await wait(fixture);
  }

  const button = (id: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(`#${id}`)!;

  it('dépublier : focus sur « Annuler », rien n’est retiré du site', async () => {
    await open(news({}));
    fixture.componentInstance.mode.set('DRAFT');
    await wait(fixture);
    button('button-publish').click();
    await wait(fixture);
    expect(document.activeElement?.id).toBe('button-unpublish-cancel');
    button('button-unpublish-cancel').click();
    await wait(fixture);
    http.expectNone('/api/admin/news/n1/unpublish');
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
});
