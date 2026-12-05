import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { Me } from './auth.models';
import { connectedGuard, roleGuard } from './role.guard';
import { SessionService } from './session.service';

@Component({ template: '' })
class Empty {}

const editor: Me = { id: 'u1', name: 'A', initials: 'A', role: 'EDITOR', hasPassword: false };
const admin: Me = { ...editor, role: 'ADMIN' };
const treasurer: Me = { ...editor, role: 'TREASURER' };

describe('gardes de route', () => {
  let session: SessionService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: Empty }]), provideHttpClient()],
    });
    session = TestBed.inject(SessionService);
    router = TestBed.inject(Router);
    session.loaded.set(true); // déjà interrogée : aucun appel réseau
  });

  const execute = (guard: ReturnType<typeof roleGuard>) =>
    TestBed.runInInjectionContext(() => guard({} as never, {} as never)) as Promise<
      boolean | UrlTree
    >;

  it('connectedGuard : sans session, renvoie vers /connexion', async () => {
    const result = await execute(connectedGuard);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('connectedGuard : avec une session, laisse passer', async () => {
    session.user.set(editor);
    expect(await execute(connectedGuard)).toBe(true);
  });

  it("roleGuard(ADMIN) : un éditeur est renvoyé à l'accueil avec le message d'accès refusé", async () => {
    session.user.set(editor);
    const result = await execute(roleGuard('ADMIN'));
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
    expect(session.accessRefused()).toBe('Accès réservé aux administrateurs');
  });

  it('roleGuard(ADMIN) : un administrateur passe', async () => {
    session.user.set(admin);
    expect(await execute(roleGuard('ADMIN'))).toBe(true);
    expect(session.accessRefused()).toBeNull();
  });

  it('roleGuard(ADMIN) : sans session, renvoie vers /connexion', async () => {
    const result = await execute(roleGuard('ADMIN'));
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('roleGuard(TREASURER) : le trésorier et un administrateur passent, un éditeur non (SPEC 013)', async () => {
    session.user.set(treasurer);
    expect(await execute(roleGuard('TREASURER'))).toBe(true);
    session.user.set(admin);
    expect(await execute(roleGuard('TREASURER'))).toBe(true);
    session.user.set(editor);
    const result = await execute(roleGuard('TREASURER'));
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
    expect(session.accessRefused()).toBe('Accès réservé au trésorier et aux administrateurs');
  });

  it('roleGuard(EDITOR) : un trésorier n’entre pas dans les contenus du site', async () => {
    session.user.set(treasurer);
    const result = await execute(roleGuard('EDITOR'));
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
    expect(session.accessRefused()).toBe('Accès réservé aux éditeurs et aux administrateurs');
    session.user.set(editor);
    expect(await execute(roleGuard('EDITOR'))).toBe(true);
  });
});
