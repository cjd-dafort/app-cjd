import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FindingsService } from './findings.service';

describe('FindingsService', () => {
  let service: FindingsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(FindingsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('appelle les routes du contrat', async () => {
    const read = service.read();
    http.expectOne({ method: 'GET', url: '/api/admin/findings' }).flush({ version: 0 });
    expect((await read).version).toBe(0);

    const saved = service.save({
      version: 0,
      title: { fr: 'T', ar: null },
      explanation: { fr: null, ar: null },
      keyFigures: [],
      examResults: [],
    });
    const put = http.expectOne({ method: 'PUT', url: '/api/admin/findings' });
    expect(put.request.body.title).toEqual({ fr: 'T', ar: null });
    put.flush({ version: 1 });
    await saved;

    const published = service.publish(1);
    const post = http.expectOne({ method: 'POST', url: '/api/admin/findings/publish' });
    expect(post.request.body).toEqual({ version: 1 });
    post.flush({ findings: { version: 2 }, warnings: [] });
    await published;

    const link = service.linkPreview('ar');
    const get = http.expectOne((r) => r.url === '/api/admin/findings/preview');
    expect(get.request.params.get('lang')).toBe('ar');
    get.flush({ url: 'x', expiresAt: 'y' });
    expect((await link).url).toBe('x');
  });
});
