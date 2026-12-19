import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { Me } from './auth.models';
import { SessionService } from './session.service';

const me: Me = {
  id: 'u1',
  name: 'Aïssata Diallo',
  initials: 'AD',
  role: 'ADMIN',
  hasPassword: false,
};

describe('SessionService', () => {
  let http: HttpTestingController;
  let service: SessionService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(SessionService);
  });

  afterEach(() => http.verify());

  /** Laisse partir l'envoi qui attendait l'interrogation de la session. */
  const settled = () => new Promise((resolve) => setTimeout(resolve));

  /** Répond à l'interrogation de la session, que les envois attendent (cookie XSRF-TOKEN). */
  async function answered(user: Me | null): Promise<void> {
    const loading = service.load();
    if (user) {
      http.expectOne('/api/auth/me').flush(user);
    } else {
      http.expectOne('/api/auth/me').flush(null, { status: 401, statusText: 'Unauthorized' });
    }
    await loading;
  }

  it("charge l'utilisateur de la session (200)", async () => {
    const loading = service.load();
    http.expectOne('/api/auth/me').flush(me);
    await loading;
    expect(service.user()).toEqual(me);
    expect(service.isAdmin()).toBe(true);
    expect(service.loaded()).toBe(true);
  });

  it('une connexion ouverte pendant l’interrogation de la session n’est pas écrasée par son 401', async () => {
    const loading = service.load();
    const connection = service.connect('prenom@exemple.com', 'secret');
    const meRequest = http.expectOne('/api/auth/me');
    meRequest.flush(null, { status: 401, statusText: 'Unauthorized' });
    await new Promise((resolve) => setTimeout(resolve));
    http.expectOne('/api/auth/login').flush({ user: me, destination: 'DASHBOARD' });
    await connection;
    await loading;
    expect(service.user()).toEqual(me);
  });

  it('une coupure réseau sur /me permet de réessayer', async () => {
    const first = service.load();
    http.expectOne('/api/auth/me').error(new ProgressEvent('error'));
    await first;
    const second = service.load();
    http.expectOne('/api/auth/me').flush(me);
    await second;
    expect(service.user()).toEqual(me);
  });

  it('un 401 signifie « non connecté », pas une erreur', async () => {
    const loading = service.load();
    http.expectOne('/api/auth/me').flush(null, { status: 401, statusText: 'Unauthorized' });
    await loading;
    expect(service.user()).toBeNull();
    expect(service.loaded()).toBe(true);
  });

  it("demande un lien avec uniquement l'adresse", async () => {
    await answered(null);
    const request = service.requestLink('prenom@exemple.com');
    await settled();
    const httpRequest = http.expectOne('/api/auth/link');
    expect(httpRequest.request.method).toBe('POST');
    expect(httpRequest.request.body).toEqual({ email: 'prenom@exemple.com' });
    httpRequest.flush({ message: 'ok' }, { status: 202, statusText: 'Accepted' });
    await request;
  });

  it("consomme le lien par POST et enregistre l'utilisateur", async () => {
    const consumption = service.consumeLink('abc-123');
    // Le POST attend l'interrogation de la session, qui pose le cookie XSRF-TOKEN (T061).
    http.expectOne('/api/auth/me').flush(null, { status: 401, statusText: 'Unauthorized' });
    await new Promise((resolve) => setTimeout(resolve));
    const httpRequest = http.expectOne('/api/auth/link/abc-123');
    expect(httpRequest.request.method).toBe('POST');
    httpRequest.flush({ user: me, destination: 'DASHBOARD' });
    const response = await consumption;
    expect(response.destination).toBe('DASHBOARD');
    expect(service.user()).toEqual(me);
  });

  it('demande un lien de réinitialisation avec le motif', async () => {
    await answered(null);
    const request = service.requestLink('prenom@exemple.com', 'PASSWORD_RESET');
    await settled();
    const httpRequest = http.expectOne('/api/auth/link');
    expect(httpRequest.request.body).toEqual({
      email: 'prenom@exemple.com',
      reason: 'PASSWORD_RESET',
    });
    httpRequest.flush({}, { status: 202, statusText: 'Accepted' });
    await request;
  });

  it("se connecte par mot de passe et enregistre l'utilisateur", async () => {
    await answered(null);
    const login = service.connect('prenom@exemple.com', 'un-bon-password');
    await settled();
    const httpRequest = http.expectOne('/api/auth/login');
    expect(httpRequest.request.method).toBe('POST');
    httpRequest.flush({ user: me, destination: 'DASHBOARD' });
    await login;
    expect(service.user()).toEqual(me);
  });

  it('change le mot de passe par PUT et note que le compte en a un', async () => {
    service.user.set(me);
    const change = service.changePassword('new-password');
    const httpRequest = http.expectOne('/api/auth/me/password');
    expect(httpRequest.request.method).toBe('PUT');
    expect(httpRequest.request.body).toEqual({ password: 'new-password' });
    httpRequest.flush(null, { status: 204, statusText: 'No Content' });
    await change;
    expect(service.user()?.hasPassword).toBe(true);
  });

  describe('déconnexion', () => {
    it("détruit la session côté API, vide l'état et revient à /connexion", async () => {
      const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      service.user.set(me);
      service.accessRefused.set('Accès réservé aux administrateurs');

      const logout = service.logout();
      const httpRequest = http.expectOne('/api/auth/deconnexion');
      expect(httpRequest.request.method).toBe('POST');
      httpRequest.flush(null, { status: 204, statusText: 'No Content' });
      await logout;

      expect(service.user()).toBeNull();
      expect(service.accessRefused()).toBeNull();
      expect(navigation).toHaveBeenCalledWith('/login');
    });

    it("vide quand même l'état si la session était déjà fermée (401)", async () => {
      const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      service.user.set(me);

      const logout = service.logout();
      http
        .expectOne('/api/auth/deconnexion')
        .flush(null, { status: 401, statusText: 'Unauthorized' });
      await logout;

      expect(service.user()).toBeNull();
      expect(navigation).toHaveBeenCalledWith('/login');
    });
  });
});
