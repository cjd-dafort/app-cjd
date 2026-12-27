import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActionsService } from './actions.service';

describe('ActionsService', () => {
  let service: ActionsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ActionsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('appelle les routes du contrat', async () => {
    const list = service.list();
    http.expectOne({ method: 'GET', url: '/api/admin/actions' }).flush({ actions: [] });
    expect((await list).actions).toEqual([]);

    const published = service.publish('a1', 3);
    const req = http.expectOne({ method: 'POST', url: '/api/admin/actions/a1/publish' });
    expect(req.request.body).toEqual({ version: 3 });
    req.flush({ action: { id: 'a1' }, warnings: [], unfeatured: [] });
    expect((await published).action.id).toBe('a1');

    const unpublished = service.unpublish('a1', 4);
    http.expectOne({ method: 'POST', url: '/api/admin/actions/a1/unpublish' }).flush({ id: 'a1' });
    await unpublished;

    const removed = service.delete('a1');
    http.expectOne({ method: 'DELETE', url: '/api/admin/actions/a1' }).flush(null);
    await removed;

    const order = service.reorder(2025, ['b', 'a']);
    const orderReq = http.expectOne({ method: 'PUT', url: '/api/admin/actions/order' });
    expect(orderReq.request.body).toEqual({ schoolYear: 2025, ids: ['b', 'a'] });
    orderReq.flush(null);
    await order;

    const featured = service.feature('a1', 5, true);
    const featuredReq = http.expectOne({ method: 'PUT', url: '/api/admin/actions/a1/featured' });
    expect(featuredReq.request.body).toEqual({ version: 5, featured: true });
    featuredReq.flush({ action: { id: 'a1' }, unfeatured: ['Autre'] });
    expect((await featured).unfeatured).toEqual(['Autre']);

    const link = service.linkPreview('a1', 'ar');
    http
      .expectOne((r) => r.url === '/api/admin/actions/a1/preview' && r.params.get('lang') === 'ar')
      .flush({ url: 'http://site/ar?preview=x#actions', expiresAt: '' });
    expect((await link).url).toContain('#actions');
  });

  it('signale les changements à la liste', () => {
    const before = service.changes();
    service.notifyChange();
    expect(service.changes()).toBe(before + 1);
  });
});
