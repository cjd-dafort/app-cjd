import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { SessionService } from './session.service';

@Component({ template: '' })
class Empty {}

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: Empty },
          { path: '', component: Empty },
        ]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => controller.verify());

  function reply(url: string, status: number, body: object | null = null) {
    http.get(url).subscribe({ error: () => undefined });
    controller.expectOne(url).flush(body, { status: status, statusText: 'Erreur' });
  }

  it("un 401 renvoie vers /connexion et oublie l'utilisateur", async () => {
    const navigation = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'A',
      initials: 'A',
      role: 'EDITOR',
      hasPassword: false,
    });
    reply('/api/admin/users', 401);
    expect(navigation).toHaveBeenCalledWith('/login');
    expect(TestBed.inject(SessionService).user()).toBeNull();
  });

  it('le 401 de /api/auth/moi est normal : aucune redirection', () => {
    const navigation = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    reply('/api/auth/me', 401);
    expect(navigation).not.toHaveBeenCalled();
  });

  it('pas de boucle : aucune redirection quand on est déjà sur /connexion', async () => {
    await router.navigateByUrl('/login');
    const navigation = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    reply('/api/admin/users', 401);
    expect(navigation).not.toHaveBeenCalled();
  });

  it('un 403 affiche « Accès réservé aux administrateurs »', () => {
    reply('/api/admin/users', 403);
    expect(TestBed.inject(SessionService).accessRefused()).toBe(
      'Accès réservé aux administrateurs',
    );
  });

  it("un 403 de requête périmée (CSRF) affiche le message de l'API, pas « réservé aux administrateurs »", () => {
    reply('/api/auth/link', 403, {
      detail: 'Votre session a expiré ou la requête est invalide. Rechargez la page.',
    });
    expect(TestBed.inject(SessionService).accessRefused()).toBe(
      'Votre session a expiré ou la requête est invalide. Rechargez la page',
    );
  });
});
