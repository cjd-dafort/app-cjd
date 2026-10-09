import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { SessionService } from './auth/session.service';
import { verifyAccessibility } from './testing/axe';

@Component({ template: '' })
class Empty {}

describe('App', () => {
  async function create() {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([
          { path: 'login', component: Empty },
          { path: 'password', component: Empty },
          { path: '', component: Empty },
        ]),
        provideHttpClient(),
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    return { fixture, session: TestBed.inject(SessionService), router: TestBed.inject(Router) };
  }

  const member = {
    id: 'u1',
    name: 'Aïssata Diallo',
    initials: 'AD',
    role: 'EDITOR' as const,
    hasPassword: false,
  };

  it('se crée', async () => {
    const { fixture } = await create();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it("pas de barre de compte quand on n'est pas connecté", async () => {
    const { fixture } = await create();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('header')).toBeNull();
  });

  it('une personne connectée voit « Mon mot de passe » et « Se déconnecter », zones de 44 px', async () => {
    const { fixture, session, router } = await create();
    await router.navigateByUrl('/');
    session.user.set(member);
    await fixture.whenStable();
    fixture.detectChanges();

    const page: HTMLElement = fixture.nativeElement;
    const link = page.querySelector('nav a')!;
    const button = page.querySelector('nav button')!;
    expect(link.textContent).toContain('Mon mot de passe');
    expect(link.getAttribute('href')).toBe('/password');
    expect(button.textContent).toContain('Se déconnecter');
    expect(link.className).toContain('min-h-11');
    expect(button.className).toContain('min-h-11');
    expect(page.querySelector('[role=img]')!.getAttribute('aria-label')).toBe('Aïssata Diallo');
  });

  it("la barre est masquée sur l'écran de connexion", async () => {
    const { fixture, session, router } = await create();
    session.user.set(member);
    await router.navigateByUrl('/login');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('header')).toBeNull();
  });

  it('« Se déconnecter » appelle la déconnexion du service', async () => {
    const { fixture, session, router } = await create();
    await router.navigateByUrl('/');
    session.user.set(member);
    const logout = vi.spyOn(session, 'logout').mockResolvedValue();
    await fixture.whenStable();
    fixture.detectChanges();

    fixture.nativeElement.querySelector('nav button').click();
    expect(logout).toHaveBeenCalledOnce();
  });

  it("accessibilité (axe-core) : la barre du compte n'a aucune violation", async () => {
    const { fixture, session, router } = await create();
    await router.navigateByUrl('/');
    session.user.set(member);
    await fixture.whenStable();
    fixture.detectChanges();
    await verifyAccessibility(fixture.nativeElement);
  });
});
