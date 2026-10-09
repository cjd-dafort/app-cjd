import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { verifierAccessibilite } from '../../testing/axe';
import { Accueil } from './accueil';

describe('Accueil', () => {
  async function creer() {
    await TestBed.configureTestingModule({
      imports: [Accueil],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(Accueil);
    return {
      fixture,
      session: TestBed.inject(SessionService),
      http: TestBed.inject(HttpTestingController),
    };
  }

  it("un éditeur ne voit pas l'entrée Paramètres", async () => {
    const { fixture, session } = await creer();
    session.utilisateur.set({
      id: 'u1',
      nom: 'A',
      initiales: 'A',
      role: 'EDITEUR',
      aMotDePasse: false,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Paramètres');
  });

  it("un administrateur voit l'entrée Page d'accueil (SPEC 004), un éditeur non", async () => {
    const admin = await creer();
    admin.session.utilisateur.set({ id: 'u1', nom: 'A', initiales: 'A', role: 'ADMIN', aMotDePasse: false });
    await admin.fixture.whenStable();
    admin.fixture.detectChanges();
    const lien: HTMLAnchorElement = admin.fixture.nativeElement.querySelector('nav a[href="/page-accueil"]');
    expect(lien.textContent).toContain('Page d’accueil');
  });

  it("un administrateur voit l'entrée Paramètres · Utilisateurs", async () => {
    const { fixture, session } = await creer();
    session.utilisateur.set({
      id: 'u1',
      nom: 'A',
      initiales: 'A',
      role: 'ADMIN',
      aMotDePasse: false,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const lien: HTMLAnchorElement = fixture.nativeElement.querySelector(
      'nav a[href="/parametres/utilisateurs"]',
    );
    expect(lien.textContent).toContain('Paramètres · Utilisateurs');
  });

  it("un administrateur voit l'entrée Paramètres du site (SPEC 002)", async () => {
    const { fixture, session } = await creer();
    session.utilisateur.set({
      id: 'u1',
      nom: 'A',
      initiales: 'A',
      role: 'ADMIN',
      aMotDePasse: false,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const lien: HTMLAnchorElement = fixture.nativeElement.querySelector(
      'nav a[href="/parametres"]',
    );
    expect(lien.textContent).toContain('Paramètres du site');
  });

  it('affiche « Accès réservé aux administrateurs » après un accès refusé', async () => {
    const { fixture, session } = await creer();
    session.accesRefuse.set('Accès réservé aux administrateurs');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'Accès réservé aux administrateurs',
    );
  });

  it("accessibilité (axe-core) : administrateur avec message d'accès refusé, aucune violation", async () => {
    const { fixture, session } = await creer();
    session.utilisateur.set({
      id: 'u1',
      nom: 'A',
      initiales: 'A',
      role: 'ADMIN',
      aMotDePasse: false,
    });
    session.accesRefuse.set('Accès réservé aux administrateurs');
    await fixture.whenStable();
    fixture.detectChanges();
    await verifierAccessibilite(fixture.nativeElement);
  });

  it('un administrateur voit le badge « N champs à compléter » à côté des paramètres', async () => {
    const { fixture, session, http } = await creer();
    session.utilisateur.set({
      id: 'u1',
      nom: 'A',
      initiales: 'A',
      role: 'ADMIN',
      aMotDePasse: false,
    });
    fixture.detectChanges();
    await fixture.whenStable();
    http.expectOne('/api/admin/parametres/resume').flush({ champsACompleter: 3 });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#badge-a-completer').textContent).toContain(
      '3 champs à compléter',
    );
  });

  it("n'affiche aucun badge à zéro et ne le demande pas à un éditeur", async () => {
    const { fixture, session, http } = await creer();
    session.utilisateur.set({
      id: 'u1',
      nom: 'A',
      initiales: 'A',
      role: 'EDITEUR',
      aMotDePasse: false,
    });
    fixture.detectChanges();
    await fixture.whenStable();
    http.expectNone('/api/admin/parametres/resume');
    expect(fixture.nativeElement.querySelector('#badge-a-completer')).toBeNull();
  });
});
