import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { UndoToast } from '../../../shared/undo-toast';
import { verifyAccessibility } from '../../../testing/axe';
import { NewsAdmin } from '../news.models';
import { NewsDesktop } from './news-desktop';

async function wait(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 4; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

const text = (value: string | null) => ({ fr: value, ar: value });

function item(id: string, over: Partial<NewsAdmin>, date: string | null): NewsAdmin {
  return {
    id,
    version: 2,
    status: 'PUBLISHED',
    slug: id,
    slugLocked: false,
    hasDraft: false,
    working: {
      coverId: null,
      displayDate: date,
      title: text(`Titre ${id}`),
      summary: text('Résumé'),
      body: text('Texte'),
    },
    cover: null,
    scheduledFor: null,
    publishedAt: null,
    author: null,
    updatedBy: null,
    updatedAt: null,
    emptyArFields: [],
    ...over,
  };
}

const LIST = [
  item('old', {}, '2026-07-05'),
  item('new', { emptyArFields: ['title'] }, '2026-08-24'),
  item('later', { status: 'SCHEDULED', scheduledFor: '2026-10-12T09:00:00Z' }, null),
  item('draft', { status: 'DRAFT' }, null),
];

describe('NewsDesktop (planche BO-PC-Actualites)', () => {
  let http: HttpTestingController;

  async function open() {
    await TestBed.configureTestingModule({
      imports: [NewsDesktop],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(NewsDesktop);
    await wait(fixture);
    http.expectOne('/api/admin/news').flush(LIST);
    await wait(fixture);
    return fixture;
  }

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  const rows = (f: ComponentFixture<unknown>) =>
    Array.from(root(f).querySelectorAll('tbody tr')).map((r) => r.getAttribute('data-row'));

  afterEach(() => http.verify());

  it('quatre onglets avec compteurs, les plus récentes d’abord', async () => {
    const f = await open();

    const tabs = Array.from(root(f).querySelectorAll('[role="tab"]')).map((t) =>
      t.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(tabs).toEqual(['Toutes 4', 'Publiées 2', 'Programmées 1', 'Brouillons 1']);
    expect(rows(f)).toEqual(['draft', 'later', 'new', 'old']);
    await verifyAccessibility(root(f));
  });

  it('dépublier depuis l’aperçu du partage, avec « Annuler »', async () => {
    const f = await open();
    f.componentInstance.list.open('old');
    await wait(f);
    expect(root(f).textContent).toContain('Aperçu du partage');

    root(f).querySelector<HTMLButtonElement>('#button-unpublish')!.click();
    await wait(f);
    const request = http.expectOne('/api/admin/news/old/unpublish');
    expect(request.request.body).toEqual({ version: 2 });
    request.flush({ ...LIST[0], status: 'DRAFT', version: 3 });
    await wait(f);
    http.expectOne('/api/admin/news').flush(LIST);
    await wait(f);

    expect(TestBed.inject(UndoToast).message()).toBe('Actualité repassée en brouillon');
    expect(TestBed.inject(UndoToast).undoable()).toBe(true);
  });

  it('US5-2 : « Partager » copie le lien public', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const f = await open();
    f.componentInstance.list.open('old');
    await wait(f);

    root(f).querySelector<HTMLButtonElement>('#button-share')!.click();
    await wait(f);
    http
      .expectOne((r) => r.url.startsWith('/api/admin/news/old/'))
      .flush({ url: 'https://exemple.test/fr/news/old' });
    await wait(f);

    expect(writeText).toHaveBeenCalledWith('https://exemple.test/fr/news/old');
    expect(TestBed.inject(UndoToast).message()).toBe('Lien de partage copié');
    delete (window.navigator as { clipboard?: unknown }).clipboard;
  });

  it('US5-3 : publier une actualité incomplète dit ce qui manque', async () => {
    const f = await open();
    f.componentInstance.list.open('draft');
    await wait(f);

    root(f).querySelector<HTMLButtonElement>('#button-publish')!.click();
    await wait(f);
    http
      .expectOne('/api/admin/news/draft/publish')
      .flush(
        { errors: [{ field: 'coverId', message: 'Photo' }] },
        { status: 422, statusText: 'Unprocessable' },
      );
    await wait(f);

    http.expectOne('/api/admin/news').flush(LIST);
    await wait(f);

    expect(TestBed.inject(UndoToast).message()).toBe(
      'À compléter avant de publier : textes en français et photo',
    );
  });

  it('US5-5 : « Repasser en brouillon » sur une actualité cochée', async () => {
    const f = await open();
    root(f).querySelector<HTMLInputElement>('tbody tr[data-row="old"] input')!.click();
    await wait(f);

    Array.from(root(f).querySelectorAll('button'))
      .find((b) => b.textContent!.includes('Repasser en brouillon'))!
      .click();
    await wait(f);
    http
      .expectOne('/api/admin/news/old/unpublish')
      .flush({ ...LIST[0], status: 'DRAFT', version: 3 });
    await wait(f);
    http.expectOne('/api/admin/news').flush(LIST);
    await wait(f);

    expect(TestBed.inject(UndoToast).undoable()).toBe(true);
  });
});
