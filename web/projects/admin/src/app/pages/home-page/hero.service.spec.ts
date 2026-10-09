import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HeroService, conflictDe, errorsFields } from './hero.service';
import { HeroInput } from './hero.models';

const EMPTY = { fr: null, ar: null };
const INPUT: HeroInput = {
  version: 3,
  title: { fr: 'Titre', ar: null },
  highlightedWord: EMPTY,
  intro: EMPTY,
  button1: EMPTY,
  button2: EMPTY,
  photoId: null,
};

describe('HeroService', () => {
  let http: HttpTestingController;
  let service: HeroService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(HeroService);
  });

  afterEach(() => http.verify());

  it('lit la version de travail', async () => {
    const promise = service.read();
    const httpRequest = http.expectOne('/api/admin/hero');
    expect(httpRequest.request.method).toBe('GET');
    httpRequest.flush({ version: 1 });
    expect(await promise).toEqual({ version: 1 } as never);
  });

  it('enregistre la saisie avec la version lue', async () => {
    const promise = service.save(INPUT);
    const httpRequest = http.expectOne('/api/admin/hero');
    expect(httpRequest.request.method).toBe('PUT');
    expect(httpRequest.request.body).toEqual(INPUT);
    httpRequest.flush({ version: 4 });
    await promise;
  });

  it('publie avec la version lue', async () => {
    const promise = service.publish(4);
    const httpRequest = http.expectOne('/api/admin/hero/publish');
    expect(httpRequest.request.method).toBe('POST');
    expect(httpRequest.request.body).toEqual({ version: 4 });
    httpRequest.flush({ hero: {}, warnings: [] });
    await promise;
  });

  it('demande l’aperçu dans la langue de l’onglet', async () => {
    const promise = service.linkPreview('ar');
    const httpRequest = http.expectOne('/api/admin/hero/preview?lang=ar');
    expect(httpRequest.request.method).toBe('GET');
    httpRequest.flush({ url: 'http://site/ar?preview=x', expiresAt: '2026-10-09T10:10:00Z' });
    expect((await promise).url).toContain('preview=');
  });

  it('extrait le conflit de version avec l’auteur et l’heure', async () => {
    const promise = service.save(INPUT);
    http.expectOne('/api/admin/hero').flush(
      {
        detail: 'Une autre personne a modifié l’accroche. Rechargez la page.',
        updatedBy: 'Salou Camara',
        updatedAt: '2026-10-09T10:00:00Z',
      },
      { status: 409, statusText: 'Conflict' },
    );

    const error = await promise.catch((e: unknown) => e);
    expect(conflictDe(error)).toEqual({
      detail: 'Une autre personne a modifié l’accroche. Rechargez la page.',
      updatedBy: 'Salou Camara',
      updatedAt: '2026-10-09T10:00:00Z',
    });
  });

  it('ne prend pas un autre 409 pour un conflit de version', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: { detail: 'Aucune modification à publier' },
    });
    expect(conflictDe(error)).toBeNull();
  });

  it('extrait les erreurs de validation par champ', async () => {
    const promise = service.save(INPUT);
    http.expectOne('/api/admin/hero').flush(
      {
        errors: [
          { field: 'highlightedWord.fr', message: 'Doit apparaître tel quel dans le titre' },
          { field: 'intro.ar', message: '220 caractères au plus' },
        ],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );

    const error = await promise.catch((e: unknown) => e);
    expect(errorsFields(error)).toEqual({
      'highlightedWord.fr': 'Doit apparaître tel quel dans le titre',
      'intro.ar': '220 caractères au plus',
    });
  });
});
