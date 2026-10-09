import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EventUpload, Media } from './media.models';
import { MediaService, isOutageNetwork, messageError } from './media.service';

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
    const events: EventUpload[] = [];
    service
      .send(new Blob(['x'], { type: 'image/jpeg' }), 'photo.jpg', 'ACTION')
      .subscribe((e) => events.push(e));

    const httpRequest = http.expectOne('/api/admin/media');
    expect(httpRequest.request.method).toBe('POST');
    const body = httpRequest.request.body as FormData;
    expect(body.get('slot')).toBe('ACTION');
    expect((body.get('file') as File).name).toBe('photo.jpg');
    expect(httpRequest.request.reportProgress).toBe(true);
  });

  it('émet la progression puis le média créé', () => {
    const events: EventUpload[] = [];
    service.send(new Blob(['x']), 'photo.jpg', 'ACTION').subscribe((e) => events.push(e));
    const httpRequest = http.expectOne('/api/admin/media');

    httpRequest.event({ type: 1, loaded: 50, total: 200 }); // HttpEventType.UploadProgress
    httpRequest.flush(media);

    expect(events).toEqual([
      { type: 'progress', percent: 25 },
      { type: 'finished', media },
    ]);
  });

  it('lit, modifie avec la version et supprime', async () => {
    const read = service.read('abc');
    http.expectOne('/api/admin/media/abc').flush(media);
    expect(await read).toEqual(media);

    const modification = service.modify('abc', { version: 3, altFr: 'Les jeunes' });
    const patch = http.expectOne('/api/admin/media/abc');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ version: 3, altFr: 'Les jeunes' });
    patch.flush(media);
    await modification;

    const deletion = service.delete('abc');
    const suppr = http.expectOne('/api/admin/media/abc');
    expect(suppr.request.method).toBe('DELETE');
    suppr.flush(null);
    await deletion;
  });

  it('montre le détail français de l’API, sinon un texte adapté à la panne', () => {
    const refusal = new HttpErrorResponse({
      status: 415,
      error: { detail: 'Ce fichier n’est pas une image acceptée (JPEG, PNG, WebP).' },
    });
    expect(messageError(refusal)).toBe(
      'Ce fichier n’est pas une image acceptée (JPEG, PNG, WebP).',
    );
    expect(messageError(new HttpErrorResponse({ status: 0 }))).toContain('connexion');
    expect(isOutageNetwork(new HttpErrorResponse({ status: 0 }))).toBe(true);
    expect(isOutageNetwork(new HttpErrorResponse({ status: 503 }))).toBe(true);
    expect(isOutageNetwork(refusal)).toBe(false);
  });
});
