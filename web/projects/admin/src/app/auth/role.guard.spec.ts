import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { Moi } from './auth.models';
import { connecteGuard, roleGuard } from './role.guard';
import { SessionService } from './session.service';

@Component({ template: '' })
class Vide {}

const editeur: Moi = { id: 'u1', nom: 'A', initiales: 'A', role: 'EDITEUR', aMotDePasse: false };
const admin: Moi = { ...editeur, role: 'ADMIN' };

describe('gardes de route', () => {
  let session: SessionService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: Vide }]), provideHttpClient()],
    });
    session = TestBed.inject(SessionService);
    router = TestBed.inject(Router);
    session.chargee.set(true); // déjà interrogée : aucun appel réseau
  });

  const executer = (garde: ReturnType<typeof roleGuard>) =>
    TestBed.runInInjectionContext(() => garde({} as never, {} as never)) as Promise<boolean | UrlTree>;

  it('connecteGuard : sans session, renvoie vers /connexion', async () => {
    const resultat = await executer(connecteGuard);
    expect(router.serializeUrl(resultat as UrlTree)).toBe('/connexion');
  });

  it('connecteGuard : avec une session, laisse passer', async () => {
    session.utilisateur.set(editeur);
    expect(await executer(connecteGuard)).toBe(true);
  });

  it('roleGuard(ADMIN) : un éditeur est renvoyé à l\'accueil avec le message d\'accès refusé', async () => {
    session.utilisateur.set(editeur);
    const resultat = await executer(roleGuard('ADMIN'));
    expect(router.serializeUrl(resultat as UrlTree)).toBe('/');
    expect(session.accesRefuse()).toBe('Accès réservé aux administrateurs');
  });

  it('roleGuard(ADMIN) : un administrateur passe', async () => {
    session.utilisateur.set(admin);
    expect(await executer(roleGuard('ADMIN'))).toBe(true);
    expect(session.accesRefuse()).toBeNull();
  });

  it('roleGuard(ADMIN) : sans session, renvoie vers /connexion', async () => {
    const resultat = await executer(roleGuard('ADMIN'));
    expect(router.serializeUrl(resultat as UrlTree)).toBe('/connexion');
  });
});
