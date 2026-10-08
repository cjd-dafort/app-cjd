import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { SessionService } from './session.service';

@Component({ template: '' })
class Vide {}

describe('authInterceptor', () => {
  let http: HttpClient;
  let controleur: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'connexion', component: Vide },
          { path: '', component: Vide },
        ]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controleur = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => controleur.verify());

  function repondre(url: string, statut: number, corps: object | null = null) {
    http.get(url).subscribe({ error: () => undefined });
    controleur.expectOne(url).flush(corps, { status: statut, statusText: 'Erreur' });
  }

  it('un 401 renvoie vers /connexion et oublie l\'utilisateur', async () => {
    const navigation = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    TestBed.inject(SessionService).utilisateur.set({
      id: 'u1', nom: 'A', initiales: 'A', role: 'EDITEUR', aMotDePasse: false,
    });
    repondre('/api/admin/utilisateurs', 401);
    expect(navigation).toHaveBeenCalledWith('/connexion');
    expect(TestBed.inject(SessionService).utilisateur()).toBeNull();
  });

  it('le 401 de /api/auth/moi est normal : aucune redirection', () => {
    const navigation = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    repondre('/api/auth/moi', 401);
    expect(navigation).not.toHaveBeenCalled();
  });

  it('pas de boucle : aucune redirection quand on est déjà sur /connexion', async () => {
    await router.navigateByUrl('/connexion');
    const navigation = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    repondre('/api/admin/utilisateurs', 401);
    expect(navigation).not.toHaveBeenCalled();
  });

  it('un 403 affiche « Accès réservé aux administrateurs »', () => {
    repondre('/api/admin/utilisateurs', 403);
    expect(TestBed.inject(SessionService).accesRefuse()).toBe('Accès réservé aux administrateurs');
  });

  it('un 403 de requête périmée (CSRF) affiche le message de l\'API, pas « réservé aux administrateurs »', () => {
    repondre('/api/auth/lien', 403, {
      detail: 'Votre session a expiré ou la requête est invalide. Rechargez la page.',
    });
    expect(TestBed.inject(SessionService).accesRefuse()).toBe(
      'Votre session a expiré ou la requête est invalide. Rechargez la page',
    );
  });
});

