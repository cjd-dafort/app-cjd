import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LeaveConfirm } from '../shared/leave-confirm';
import { SessionService } from './session.service';

describe('Déconnexion avec une saisie en cours (SPEC 011.3, FR-005)', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    const confirm = TestBed.inject(LeaveConfirm);
    TestBed.runInInjectionContext(() => confirm.register(() => true));
    return {
      confirm,
      session: TestBed.inject(SessionService),
      http: TestBed.inject(HttpTestingController),
    };
  }

  it('« Continuer » garde la session ouverte', async () => {
    const { confirm, session, http } = setup();
    const done = session.logout();
    expect(confirm.pending()).toBe(true);
    confirm.reply(false);
    await done;
    http.expectNone('/api/auth/deconnexion');
  });

  it('« Abandonner » déconnecte', async () => {
    const { confirm, session, http } = setup();
    const done = session.logout();
    confirm.reply(true);
    await Promise.resolve();
    http.expectOne('/api/auth/deconnexion').flush({});
    await done;
    expect(session.user()).toBeNull();
  });
});
