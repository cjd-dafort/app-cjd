import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { MessagesService } from './messages.service';

describe('MessagesService', () => {
  let http: HttpTestingController;
  let service: MessagesService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(MessagesService);
  });

  it('liste avec filtre, recherche et page', () => {
    void service.list('UNREAD', ' étoile ', 2, 20);
    const call = http.expectOne((r) => r.url === '/api/admin/messages');
    expect(call.request.params.get('status')).toBe('UNREAD');
    expect(call.request.params.get('q')).toBe('étoile');
    expect(call.request.params.get('page')).toBe('2');
    expect(call.request.params.get('size')).toBe('20');
    call.flush({});
  });

  it('sans filtre ni recherche, n’envoie ni statut ni terme', () => {
    void service.list('ALL', '  ', 0);
    const call = http.expectOne((r) => r.url === '/api/admin/messages');
    expect(call.request.params.has('status')).toBe(false);
    expect(call.request.params.has('q')).toBe(false);
    call.flush({});
  });

  it('lit, modifie et supprime un message', () => {
    void service.read('m1');
    http.expectOne({ method: 'GET', url: '/api/admin/messages/m1' }).flush({});
    void service.patch('m1', { handled: true, note: null });
    const patch = http.expectOne({ method: 'PATCH', url: '/api/admin/messages/m1' });
    expect(patch.request.body).toEqual({ handled: true, note: null });
    patch.flush({});
    void service.delete('m1');
    http.expectOne({ method: 'DELETE', url: '/api/admin/messages/m1' }).flush(null);
  });

  it('adresse d’export du filtre courant', () => {
    expect(service.exportAddress('ALL', '')).toBe('/api/admin/messages/export.csv');
    expect(service.exportAddress('HANDLED', 'aïcha')).toBe(
      '/api/admin/messages/export.csv?status=HANDLED&q=a%C3%AFcha',
    );
  });
});
