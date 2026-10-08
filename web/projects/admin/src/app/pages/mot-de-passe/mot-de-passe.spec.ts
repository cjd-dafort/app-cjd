import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { verifierAccessibilite } from '../../testing/axe';
import { MotDePasse } from './mot-de-passe';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function attendre(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('MotDePasse', () => {
  let fixture: ComponentFixture<MotDePasse>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MotDePasse],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MotDePasse);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function saisir(valeur: string) {
    const champ = page.querySelector<HTMLInputElement>('#nouveau-mot-de-passe')!;
    champ.value = valeur;
    champ.dispatchEvent(new Event('input'));
  }

  async function valider() {
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await attendre(fixture);
  }

  it('accessibilité : libellé lié, nouveau mot de passe, aide et zones tactiles', () => {
    const champ = page.querySelector<HTMLInputElement>('#nouveau-mot-de-passe')!;
    expect(page.querySelector('label[for=nouveau-mot-de-passe]')!.textContent).toContain('Nouveau mot de passe');
    expect(champ.type).toBe('password');
    expect(champ.autocomplete).toBe('new-password');
    expect(page.querySelector('#mot-de-passe-aide')!.textContent).toContain('Au moins 10 caractères.');
    expect(champ.className).toMatch(/min-h-1[12]/);
    expect(page.querySelector('button[type=submit]')!.className).toMatch(/min-h-1[12]/);
  });

  it('refuse moins de 10 caractères sans appeler l\'API', async () => {
    saisir('court');
    await valider();
    http.expectNone('/api/auth/moi/mot-de-passe');
    expect(page.querySelector('[role=alert]')!.textContent).toContain('au moins 10 caractères');
    expect(page.querySelector('#nouveau-mot-de-passe')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('enregistre le mot de passe puis retourne au tableau de bord', async () => {
    const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    saisir('0123456789');
    await valider();

    const requete = http.expectOne('/api/auth/moi/mot-de-passe');
    expect(requete.request.method).toBe('PUT');
    expect(requete.request.body).toEqual({ motDePasse: '0123456789' });
    requete.flush(null, { status: 204, statusText: 'No Content' });
    await attendre(fixture);

    expect(navigation).toHaveBeenCalledWith('/');
  });

  it('affiche l\'erreur de l\'API', async () => {
    saisir('0123456789');
    await valider();
    http
      .expectOne('/api/auth/moi/mot-de-passe')
      .flush(
        { erreurs: [{ champ: 'motDePasse', message: 'Le mot de passe doit contenir au moins 10 caractères' }] },
        { status: 400, statusText: 'Bad Request' },
      );
    await attendre(fixture);

    expect(page.querySelector('[role=alert]')!.textContent).toContain('au moins 10 caractères');
  });

  it('« Plus tard » ramène à l\'accueil', () => {
    expect(page.querySelector('a')!.getAttribute('href')).toBe('/');
  });

  it('accessibilité (axe-core) : formulaire puis erreur, aucune violation', async () => {
    await verifierAccessibilite(page);
    saisir('court');
    await valider();
    expect(page.querySelector('[role=alert]')).not.toBeNull();
    await verifierAccessibilite(page);
  });
});
