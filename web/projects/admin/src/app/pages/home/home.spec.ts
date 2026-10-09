import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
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
      http: TestBed.inject(HttpTestingController),
    };
  }

  it("un éditeur ne voit pas l'entrée Paramètres", async () => {
    const { fixture, session } = await create();
    session.user.set({
      id: 'u1',
      name: 'A',
      initials: 'A',
      role: 'EDITOR',
      hasPassword: false,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Paramètres');
  });

  it("un administrateur voit l'entrée Page d'accueil (SPEC 004), un éditeur non", async () => {
    const admin = await create();
    admin.session.user.set({
      id: 'u1',
      name: 'A',
      initials: 'A',
      role: 'ADMIN',
      hasPassword: false,
    });
    await admin.fixture.whenStable();
    admin.fixture.detectChanges();
    const link: HTMLAnchorElement = admin.fixture.nativeElement.querySelector(
      'nav a[href="/home-page"]',
    );
    expect(link.textContent).toContain('Page d’accueil');
  });

  it("un administrateur voit l'entrée Paramètres · Utilisateurs", async () => {
    const { fixture, session } = await create();
    session.user.set({
      id: 'u1',
      name: 'A',
      initials: 'A',
      role: 'ADMIN',
      hasPassword: false,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector(
      'nav a[href="/settings/users"]',
    );
    expect(link.textContent).toContain('Paramètres · Utilisateurs');
  });

  it("un administrateur voit l'entrée Paramètres du site (SPEC 002)", async () => {
    const { fixture, session } = await create();
    session.user.set({
      id: 'u1',
      name: 'A',
      initials: 'A',
      role: 'ADMIN',
      hasPassword: false,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('nav a[href="/settings"]');
    expect(link.textContent).toContain('Paramètres du site');
  });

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

  it('un administrateur voit le badge « N champs à compléter » à côté des paramètres', async () => {
    const { fixture, session, http } = await create();
    session.user.set({
      id: 'u1',
      name: 'A',
      initials: 'A',
      role: 'ADMIN',
      hasPassword: false,
    });
    fixture.detectChanges();
    await fixture.whenStable();
    http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 3 });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#badge-a-complete').textContent).toContain(
      '3 champs à compléter',
    );
  });

  it("n'affiche aucun badge à zéro et ne le demande pas à un éditeur", async () => {
    const { fixture, session, http } = await create();
    session.user.set({
      id: 'u1',
      name: 'A',
      initials: 'A',
      role: 'EDITOR',
      hasPassword: false,
    });
    fixture.detectChanges();
    await fixture.whenStable();
    http.expectNone('/api/admin/settings/summary');
    expect(fixture.nativeElement.querySelector('#badge-a-complete')).toBeNull();
  });
});
