import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CashService } from '../cash/cash.service';
import { MessagesCounter } from './messages-counter';

describe('MessagesCounter', () => {
  let http: HttpTestingController;
  let counter: MessagesCounter;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    counter = TestBed.inject(MessagesCounter);
  });

  afterEach(() => {
    counter.stop();
    vi.useRealTimers();
  });

  it('lit le nombre de messages non lus au démarrage, une seule fois', async () => {
    counter.start();
    counter.start();
    http.expectOne('/api/admin/counters').flush({ unreadMessages: 4 });
    await vi.advanceTimersByTimeAsync(0);

    expect(counter.unread()).toBe(4);
    http.expectNone('/api/admin/counters');
  });

  it('relit chaque minute et à chaque navigation', async () => {
    counter.start();
    http.expectOne('/api/admin/counters').flush({ unreadMessages: 1 });
    await vi.advanceTimersByTimeAsync(60_000);
    http.expectOne('/api/admin/counters').flush({ unreadMessages: 2 });
    await vi.advanceTimersByTimeAsync(0);
    expect(counter.unread()).toBe(2);

    await TestBed.inject(Router).navigateByUrl('/messages');
    http.expectOne('/api/admin/counters').flush({ unreadMessages: 0 });
    await vi.advanceTimersByTimeAsync(0);
    expect(counter.unread()).toBe(0);
  });

  it('un compte sans accès aux messages n’a pas de nombre', async () => {
    counter.start();
    http.expectOne('/api/admin/counters').flush({});
    await vi.advanceTimersByTimeAsync(0);
    expect(counter.unread()).toBeNull();
    expect(counter.pendingExpenses()).toBeNull();
  });

  it('lit aussi les dépenses à valider (SPEC 026, administrateur)', async () => {
    counter.start();
    http.expectOne('/api/admin/counters').flush({ unreadMessages: 1, pendingExpenses: 2 });
    await vi.advanceTimersByTimeAsync(0);
    expect(counter.pendingExpenses()).toBe(2);

    counter.stop();
    expect(counter.pendingExpenses()).toBeNull();
  });

  it('garde la dernière valeur si la lecture échoue', async () => {
    counter.start();
    http.expectOne('/api/admin/counters').flush({ unreadMessages: 5 });
    await vi.advanceTimersByTimeAsync(60_000);
    http.expectOne('/api/admin/counters').flush(null, { status: 500, statusText: 'Erreur' });
    await vi.advanceTimersByTimeAsync(0);
    expect(counter.unread()).toBe(5);
  });

  it('relit les pastilles après un changement de la caisse (SPEC 030, FR-004)', async () => {
    counter.start();
    http.expectOne('/api/admin/counters').flush({ pendingExpenses: 2 });
    await vi.advanceTimersByTimeAsync(0);

    TestBed.inject(CashService).changed();
    TestBed.tick();
    http.expectOne('/api/admin/counters').flush({ pendingExpenses: 1 });
    await vi.advanceTimersByTimeAsync(0);

    expect(counter.pendingExpenses()).toBe(1);
  });
});
