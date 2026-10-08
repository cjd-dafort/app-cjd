import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { verifierAccessibilite } from '../../testing/axe';
import { Accueil } from './accueil';

describe('Accueil', () => {
  async function creer() {
    await TestBed.configureTestingModule({
      imports: [Accueil],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
    const fixture = TestBed.createComponent(Accueil);
    return { fixture, session: TestBed.inject(SessionService) };
  }

  it('un éditeur ne voit pas l\'entrée Paramètres', async () => {
    const { fixture, session } = await creer();
    session.utilisateur.set({ id: 'u1', nom: 'A', initiales: 'A', role: 'EDITEUR', aMotDePasse: false });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Paramètres');
  });

  it('un administrateur voit l\'entrée Paramètres · Utilisateurs', async () => {
    const { fixture, session } = await creer();
    session.utilisateur.set({ id: 'u1', nom: 'A', initiales: 'A', role: 'ADMIN', aMotDePasse: false });
    await fixture.whenStable();
    fixture.detectChanges();
    const lien: HTMLAnchorElement = fixture.nativeElement.querySelector('nav a');
    expect(lien.textContent).toContain('Paramètres · Utilisateurs');
    expect(lien.getAttribute('href')).toBe('/parametres/utilisateurs');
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

  it('accessibilité (axe-core) : administrateur avec message d\'accès refusé, aucune violation', async () => {
    const { fixture, session } = await creer();
    session.utilisateur.set({ id: 'u1', nom: 'A', initiales: 'A', role: 'ADMIN', aMotDePasse: false });
    session.accesRefuse.set('Accès réservé aux administrateurs');
    await fixture.whenStable();
    fixture.detectChanges();
    await verifierAccessibilite(fixture.nativeElement);
  });
});
