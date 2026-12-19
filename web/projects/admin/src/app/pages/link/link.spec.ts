import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { verifyAccessibility } from '../../testing/axe';
import { Link } from './link';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('Lien', () => {
  let fixture: ComponentFixture<Link>;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Link],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(Link);
    fixture.componentRef.setInput('token', 'token-de-test');
  });

  afterEach(() => http.verify());

  /** Le POST attend l'interrogation de la session (cookie XSRF-TOKEN, T061) : on y répond « non connecté ». */
  async function sessionChecked(): Promise<void> {
    http.expectOne('/api/auth/me').flush(null, { status: 401, statusText: 'Unauthorized' });
    await wait(fixture);
  }

  it('consomme le jeton par POST puis ouvre le tableau de bord', async () => {
    const navigation = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
    await sessionChecked();

    const httpRequest = http.expectOne('/api/auth/link/token-de-test');
    expect(httpRequest.request.method).toBe('POST');
    httpRequest.flush({
      user: { id: 'u1', name: 'A', initials: 'A', role: 'EDITOR', hasPassword: false },
      destination: 'DASHBOARD',
    });
    await wait(fixture);

    // replaceUrl : l'adresse qui contient le jeton ne reste pas dans l'historique.
    expect(navigation).toHaveBeenCalledWith('/', { replaceUrl: true });
  });

  it("un lien expiré ou déjà utilisé propose d'en demander un nouveau", async () => {
    fixture.detectChanges();
    await sessionChecked();
    http
      .expectOne('/api/auth/link/token-de-test')
      .flush(
        { detail: 'Ce lien a déjà été utilisé ou a expiré. Demandez un nouveau lien.' },
        { status: 410, statusText: 'Gone' },
      );
    await wait(fixture);

    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('h1')!.textContent).toContain("Ce lien n'est plus valable");
    expect(page.querySelector('[role=status]')!.textContent).toContain('Le lien est invalide');
    const link = page.querySelector('a')!;
    expect(link.textContent).toContain('Recevoir un nouveau lien');
    expect(link.getAttribute('href')).toBe('/forgot-password');
  });

  it('un lien de réinitialisation mène au nouveau mot de passe', async () => {
    const navigation = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
    await sessionChecked();
    http.expectOne('/api/auth/link/token-de-test').flush({
      user: { id: 'u1', name: 'A', initials: 'A', role: 'EDITOR', hasPassword: true },
      destination: 'PASSWORD',
    });
    await wait(fixture);

    expect(navigation).toHaveBeenCalledWith('/new-password', { replaceUrl: true });
  });

  it('accessibilité (axe-core) : état de chargement puis lien expiré, aucune violation', async () => {
    fixture.detectChanges();
    await verifyAccessibility(fixture.nativeElement);
    await sessionChecked();
    http
      .expectOne('/api/auth/link/token-de-test')
      .flush({ detail: 'Ce lien a expiré.' }, { status: 410, statusText: 'Gone' });
    await wait(fixture);
    await verifyAccessibility(fixture.nativeElement);
  });
});
