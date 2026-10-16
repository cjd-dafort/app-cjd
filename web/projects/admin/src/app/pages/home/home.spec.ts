import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { Home } from './home';

describe('Accueil', () => {
  async function create() {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(Home);
    return {
      fixture,
      session: TestBed.inject(SessionService),
    };
  }

  it('affiche « Accès réservé aux administrateurs » après un accès refusé', async () => {
    const { fixture, session } = await create();
    session.accessRefused.set('Accès réservé aux administrateurs');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'Accès réservé aux administrateurs',
    );
  });

  it("accessibilité (axe-core) : administrateur avec message d'accès refusé, aucune violation", async () => {
    const { fixture, session } = await create();
    session.user.set({
      id: 'u1',
      name: 'A',
      initials: 'A',
      role: 'ADMIN',
      hasPassword: false,
    });
    session.accessRefused.set('Accès réservé aux administrateurs');
    await fixture.whenStable();
    fixture.detectChanges();
    await verifyAccessibility(fixture.nativeElement);
  });

  it('affiche le titre de page « Tableau de bord » et ne porte plus la navigation', async () => {
    const { fixture } = await create();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Tableau de bord');
    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
  });
});
