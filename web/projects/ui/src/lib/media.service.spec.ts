import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EvenementEnvoi, Media } from './media.models';
import { MediaService, estPanneReseau, messageErreur } from './media.service';

const media = { id: 'abc', version: 0 } as Media;

describe('MediaService', () => {
  let service: MediaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MediaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('envoie le fichier et l’emplacement en multipart', () => {
    const evenements: EvenementEnvoi[] = [];
    service
      .envoyer(new Blob(['x'], { type: 'image/jpeg' }), 'photo.jpg', 'ACTION')
      .subscribe((e) => evenements.push(e));

    const requete = http.expectOne('/api/admin/medias');
    expect(requete.request.method).toBe('POST');
    const corps = requete.request.body as FormData;
    expect(corps.get('emplacement')).toBe('ACTION');
    expect((corps.get('fichier') as File).name).toBe('photo.jpg');
    expect(requete.request.reportProgress).toBe(true);
  });

  it('émet la progression puis le média créé', () => {
    const evenements: EvenementEnvoi[] = [];
    service.envoyer(new Blob(['x']), 'photo.jpg', 'ACTION').subscribe((e) => evenements.push(e));
    const requete = http.expectOne('/api/admin/medias');

    requete.event({ type: 1, loaded: 50, total: 200 }); // HttpEventType.UploadProgress
    requete.flush(media);

    expect(evenements).toEqual([
      { type: 'progression', pourcent: 25 },
      { type: 'termine', media },
    ]);
  });

  it('lit, modifie avec la version et supprime', async () => {
    const lecture = service.lire('abc');
    http.expectOne('/api/admin/medias/abc').flush(media);
    expect(await lecture).toEqual(media);

    const modification = service.modifier('abc', { version: 3, altFr: 'Les jeunes' });
    const patch = http.expectOne('/api/admin/medias/abc');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ version: 3, altFr: 'Les jeunes' });
    patch.flush(media);
    await modification;

    const suppression = service.supprimer('abc');
    const suppr = http.expectOne('/api/admin/medias/abc');
    expect(suppr.request.method).toBe('DELETE');
    suppr.flush(null);
    await suppression;
  });

  it('montre le détail français de l’API, sinon un texte adapté à la panne', () => {
    const refus = new HttpErrorResponse({
      status: 415,
      error: { detail: 'Ce fichier n’est pas une image acceptée (JPEG, PNG, WebP).' },
    });
    expect(messageErreur(refus)).toBe('Ce fichier n’est pas une image acceptée (JPEG, PNG, WebP).');
    expect(messageErreur(new HttpErrorResponse({ status: 0 }))).toContain('connexion');
    expect(estPanneReseau(new HttpErrorResponse({ status: 0 }))).toBe(true);
    expect(estPanneReseau(new HttpErrorResponse({ status: 503 }))).toBe(true);
    expect(estPanneReseau(refus)).toBe(false);
  });
});
