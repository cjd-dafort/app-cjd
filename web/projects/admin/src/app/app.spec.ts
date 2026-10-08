import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { SessionService } from './auth/session.service';
import { verifierAccessibilite } from './testing/axe';

@Component({ template: '' })
class Vide {}

describe('App', () => {
  async function creer() {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([
          { path: 'connexion', component: Vide },
          { path: 'mot-de-passe', component: Vide },
          { path: '', component: Vide },
        ]),
        provideHttpClient(),
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    return { fixture, session: TestBed.inject(SessionService), router: TestBed.inject(Router) };
  }

  const membre = { id: 'u1', nom: 'Aïssata Diallo', initiales: 'AD', role: 'EDITEUR' as const, aMotDePasse: false };

  it('se crée', async () => {
    const { fixture } = await creer();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('pas de barre de compte quand on n\'est pas connecté', async () => {
    const { fixture } = await creer();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('header')).toBeNull();
  });

  it('une personne connectée voit « Mon mot de passe » et « Se déconnecter », zones de 44 px', async () => {
    const { fixture, session, router } = await creer();
    await router.navigateByUrl('/');
    session.utilisateur.set(membre);
    await fixture.whenStable();
    fixture.detectChanges();

    const page: HTMLElement = fixture.nativeElement;
    const lien = page.querySelector('nav a')!;
    const bouton = page.querySelector('nav button')!;
    expect(lien.textContent).toContain('Mon mot de passe');
    expect(lien.getAttribute('href')).toBe('/mot-de-passe');
    expect(bouton.textContent).toContain('Se déconnecter');
    expect(lien.className).toContain('min-h-11');
    expect(bouton.className).toContain('min-h-11');
    expect(page.querySelector('[role=img]')!.getAttribute('aria-label')).toBe('Aïssata Diallo');
  });

  it('la barre est masquée sur l\'écran de connexion', async () => {
    const { fixture, session, router } = await creer();
    session.utilisateur.set(membre);
    await router.navigateByUrl('/connexion');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('header')).toBeNull();
  });

  it('« Se déconnecter » appelle la déconnexion du service', async () => {
    const { fixture, session, router } = await creer();
    await router.navigateByUrl('/');
    session.utilisateur.set(membre);
    const deconnexion = vi.spyOn(session, 'deconnecter').mockResolvedValue();
    await fixture.whenStable();
    fixture.detectChanges();

    fixture.nativeElement.querySelector('nav button').click();
    expect(deconnexion).toHaveBeenCalledOnce();
  });

  it('accessibilité (axe-core) : la barre du compte n\'a aucune violation', async () => {
    const { fixture, session, router } = await creer();
    await router.navigateByUrl('/');
    session.utilisateur.set(membre);
    await fixture.whenStable();
    fixture.detectChanges();
    await verifierAccessibilite(fixture.nativeElement);
  });
});
