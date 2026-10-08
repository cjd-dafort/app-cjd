import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { Moi } from './auth.models';
import { SessionService } from './session.service';

const moi: Moi = { id: 'u1', nom: 'Aïssata Diallo', initiales: 'AD', role: 'ADMIN', aMotDePasse: false };

describe('SessionService', () => {
  let http: HttpTestingController;
  let service: SessionService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(SessionService);
  });

  afterEach(() => http.verify());

  it("charge l'utilisateur de la session (200)", async () => {
    const chargement = service.charger();
    http.expectOne('/api/auth/moi').flush(moi);
    await chargement;
    expect(service.utilisateur()).toEqual(moi);
    expect(service.estAdministrateur()).toBe(true);
    expect(service.chargee()).toBe(true);
  });

  it('un 401 signifie « non connecté », pas une erreur', async () => {
    const chargement = service.charger();
    http.expectOne('/api/auth/moi').flush(null, { status: 401, statusText: 'Unauthorized' });
    await chargement;
    expect(service.utilisateur()).toBeNull();
    expect(service.chargee()).toBe(true);
  });

  it('demande un lien avec uniquement l\'adresse', async () => {
    const demande = service.demanderLien('prenom@exemple.com');
    const requete = http.expectOne('/api/auth/lien');
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body).toEqual({ email: 'prenom@exemple.com' });
    requete.flush({ message: 'ok' }, { status: 202, statusText: 'Accepted' });
    await demande;
  });

  it('consomme le lien par POST et enregistre l\'utilisateur', async () => {
    const consommation = service.consommerLien('abc-123');
    const requete = http.expectOne('/api/auth/lien/abc-123');
    expect(requete.request.method).toBe('POST');
    requete.flush({ utilisateur: moi, destination: 'TABLEAU_DE_BORD' });
    const reponse = await consommation;
    expect(reponse.destination).toBe('TABLEAU_DE_BORD');
    expect(service.utilisateur()).toEqual(moi);
  });

  it('demande un lien de réinitialisation avec le motif', async () => {
    const demande = service.demanderLien('prenom@exemple.com', 'REINITIALISATION');
    const requete = http.expectOne('/api/auth/lien');
    expect(requete.request.body).toEqual({ email: 'prenom@exemple.com', motif: 'REINITIALISATION' });
    requete.flush({}, { status: 202, statusText: 'Accepted' });
    await demande;
  });

  it('se connecte par mot de passe et enregistre l\'utilisateur', async () => {
    const connexion = service.connecter('prenom@exemple.com', 'un-bon-mot-de-passe');
    const requete = http.expectOne('/api/auth/connexion');
    expect(requete.request.method).toBe('POST');
    requete.flush({ utilisateur: moi, destination: 'TABLEAU_DE_BORD' });
    await connexion;
    expect(service.utilisateur()).toEqual(moi);
  });

  it('change le mot de passe par PUT et note que le compte en a un', async () => {
    service.utilisateur.set(moi);
    const changement = service.changerMotDePasse('nouveau-mot-de-passe');
    const requete = http.expectOne('/api/auth/moi/mot-de-passe');
    expect(requete.request.method).toBe('PUT');
    expect(requete.request.body).toEqual({ motDePasse: 'nouveau-mot-de-passe' });
    requete.flush(null, { status: 204, statusText: 'No Content' });
    await changement;
    expect(service.utilisateur()?.aMotDePasse).toBe(true);
  });

  describe('déconnexion', () => {
    it('détruit la session côté API, vide l\'état et revient à /connexion', async () => {
      const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      service.utilisateur.set(moi);
      service.accesRefuse.set('Accès réservé aux administrateurs');

      const deconnexion = service.deconnecter();
      const requete = http.expectOne('/api/auth/deconnexion');
      expect(requete.request.method).toBe('POST');
      requete.flush(null, { status: 204, statusText: 'No Content' });
      await deconnexion;

      expect(service.utilisateur()).toBeNull();
      expect(service.accesRefuse()).toBeNull();
      expect(navigation).toHaveBeenCalledWith('/connexion');
    });

    it('vide quand même l\'état si la session était déjà fermée (401)', async () => {
      const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      service.utilisateur.set(moi);

      const deconnexion = service.deconnecter();
      http.expectOne('/api/auth/deconnexion').flush(null, { status: 401, statusText: 'Unauthorized' });
      await deconnexion;

      expect(service.utilisateur()).toBeNull();
      expect(navigation).toHaveBeenCalledWith('/connexion');
    });
  });
});

