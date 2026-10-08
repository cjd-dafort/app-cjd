import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { verifierAccessibilite } from '../../testing/axe';
import { Lien } from './lien';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function attendre(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('Lien', () => {
  let fixture: ComponentFixture<Lien>;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Lien],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(Lien);
    fixture.componentRef.setInput('jeton', 'jeton-de-test');
  });

  afterEach(() => http.verify());

  it('consomme le jeton par POST puis ouvre le tableau de bord', async () => {
    const navigation = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();

    const requete = http.expectOne('/api/auth/lien/jeton-de-test');
    expect(requete.request.method).toBe('POST');
    requete.flush({
      utilisateur: { id: 'u1', nom: 'A', initiales: 'A', role: 'EDITEUR', aMotDePasse: false },
      destination: 'TABLEAU_DE_BORD',
    });
    await attendre(fixture);

    // replaceUrl : l'adresse qui contient le jeton ne reste pas dans l'historique.
    expect(navigation).toHaveBeenCalledWith('/', { replaceUrl: true });
  });

  it('un lien expiré ou déjà utilisé propose d\'en demander un nouveau', async () => {
    fixture.detectChanges();
    http
      .expectOne('/api/auth/lien/jeton-de-test')
      .flush(
        { detail: 'Ce lien a déjà été utilisé ou a expiré. Demandez un nouveau lien.' },
        { status: 410, statusText: 'Gone' },
      );
    await attendre(fixture);

    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('Demandez un nouveau lien');
    expect(page.querySelector('[role=status]')!.textContent).toContain('Le lien est invalide');
    const lien = page.querySelector('a')!;
    expect(lien.textContent).toContain('Demander un nouveau lien');
    expect(lien.getAttribute('href')).toBe('/connexion');
  });

  it('accessibilité (axe-core) : état de chargement puis lien expiré, aucune violation', async () => {
    fixture.detectChanges();
    await verifierAccessibilite(fixture.nativeElement);
    http
      .expectOne('/api/auth/lien/jeton-de-test')
      .flush({ detail: 'Ce lien a expiré.' }, { status: 410, statusText: 'Gone' });
    await attendre(fixture);
    await verifierAccessibilite(fixture.nativeElement);
  });
});
