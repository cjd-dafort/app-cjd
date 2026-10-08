import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { verifierAccessibilite } from '../../testing/axe';
import { Connexion } from './connexion';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function attendre(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('Connexion', () => {
  let fixture: ComponentFixture<Connexion>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Connexion],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Connexion);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function saisir(adresse: string) {
    const champ = page.querySelector<HTMLInputElement>('#email')!;
    champ.value = adresse;
    champ.dispatchEvent(new Event('input'));
  }

  function saisirMotDePasse(motDePasse: string) {
    const champ = page.querySelector<HTMLInputElement>('#mot-de-passe')!;
    champ.value = motDePasse;
    champ.dispatchEvent(new Event('input'));
  }

  async function basculer() {
    const bascule = [...page.querySelectorAll<HTMLButtonElement>('button[type=button]')].find((b) =>
      /Utiliser un mot de passe|Recevoir un lien par e-mail/.test(b.textContent!),
    )!;
    bascule.click();
    await attendre(fixture);
  }

  async function valider() {
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await attendre(fixture);
  }

  it('affiche le formulaire de la maquette', () => {
    expect(page.querySelector('h1')!.textContent).toContain('Connexion');
    expect(page.textContent).toContain('Backoffice du C.J.D');
    expect(page.textContent).toContain('Accès réservé aux membres du bureau.');
    expect(page.querySelector('button[type=submit]')!.textContent).toContain('Recevoir un lien de connexion');
  });

  it('accessibilité : le champ a un libellé, un type e-mail et une autocomplétion', () => {
    const champ = page.querySelector<HTMLInputElement>('#email')!;
    expect(page.querySelector('label[for=email]')!.textContent).toContain('Adresse e-mail');
    expect(champ.type).toBe('email');
    expect(champ.autocomplete).toBe('email');
    // zones tactiles d'au moins 44 px (min-h-11 = 44 px, min-h-12 = 48 px)
    expect(champ.className).toMatch(/min-h-1[12]/);
    expect(page.querySelector('button[type=submit]')!.className).toMatch(/min-h-1[12]/);
  });

  it('envoie l\'adresse puis affiche « Vérifiez votre boîte e-mail »', async () => {
    saisir('  prenom@exemple.com ');
    await valider();

    const requete = http.expectOne('/api/auth/lien');
    expect(requete.request.body).toEqual({ email: 'prenom@exemple.com' });
    requete.flush({ message: 'ok' }, { status: 202, statusText: 'Accepted' });
    await attendre(fixture);

    const etat = page.querySelector('[role=status]')!;
    expect(etat.textContent).toContain('Vérifiez votre boîte e-mail');
    expect(etat.textContent).toContain('Il est valable 15 minutes.');
    expect(page.querySelector('form')).toBeNull();
  });

  it('« Utiliser une autre adresse » ramène au formulaire', async () => {
    saisir('prenom@exemple.com');
    await valider();
    http.expectOne('/api/auth/lien').flush({}, { status: 202, statusText: 'Accepted' });
    await attendre(fixture);

    page.querySelector<HTMLButtonElement>('[role=status] button')!.click();
    await attendre(fixture);

    expect(page.querySelector('form')).not.toBeNull();
  });

  it('refuse une adresse vide sans appeler l\'API', async () => {
    await valider();
    http.expectNone('/api/auth/lien');
    expect(page.querySelector('#email-erreur')!.textContent).toContain('Saisissez votre adresse e-mail.');
    expect(page.querySelector('#email')!.getAttribute('aria-invalid')).toBe('true');
    expect(page.querySelector('#email')!.getAttribute('aria-describedby')).toBe('email-erreur');
    expect(document.activeElement!.id).toBe('email'); // le focus va au champ fautif
  });

  it('affiche un message clair quand la limite est atteinte (429)', async () => {
    saisir('prenom@exemple.com');
    await valider();
    http.expectOne('/api/auth/lien').flush(null, { status: 429, statusText: 'Too Many Requests' });
    await attendre(fixture);

    expect(page.querySelector('[role=alert]')!.textContent).toContain('Trop de tentatives');
    expect(page.querySelector('form')).not.toBeNull();
  });

  describe('par mot de passe', () => {
    it('« Utiliser un mot de passe » affiche le champ, le libellé « Se connecter » et « Mot de passe oublié ? »', async () => {
      expect(page.querySelector('#mot-de-passe')).toBeNull();
      expect(page.textContent).toContain('Utiliser un mot de passe');

      await basculer();

      const champ = page.querySelector<HTMLInputElement>('#mot-de-passe')!;
      expect(champ.type).toBe('password');
      expect(champ.autocomplete).toBe('current-password');
      expect(page.querySelector('label[for=mot-de-passe]')!.textContent).toContain('Mot de passe');
      expect(page.querySelector('button[type=submit]')!.textContent).toContain('Se connecter');
      expect(page.textContent).toContain('Mot de passe oublié ?');
      expect(page.textContent).toContain('Recevoir un lien par e-mail');
    });

    it('revient au lien magique avec « Recevoir un lien par e-mail »', async () => {
      await basculer();
      await basculer();
      expect(page.querySelector('#mot-de-passe')).toBeNull();
      expect(page.querySelector('button[type=submit]')!.textContent).toContain('Recevoir un lien de connexion');
    });

    it('se connecte puis ouvre le tableau de bord', async () => {
      const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      await basculer();
      saisir('prenom@exemple.com');
      saisirMotDePasse('un-bon-mot-de-passe');
      await valider();

      const requete = http.expectOne('/api/auth/connexion');
      expect(requete.request.body).toEqual({ email: 'prenom@exemple.com', motDePasse: 'un-bon-mot-de-passe' });
      requete.flush({
        utilisateur: { id: 'u1', nom: 'A', initiales: 'A', role: 'EDITEUR', aMotDePasse: true },
        destination: 'TABLEAU_DE_BORD',
      });
      await attendre(fixture);

      expect(navigation).toHaveBeenCalledWith('/');
    });

    it('affiche « E-mail ou mot de passe incorrect » sans dire lequel est faux', async () => {
      await basculer();
      saisir('prenom@exemple.com');
      saisirMotDePasse('mauvais');
      await valider();
      http
        .expectOne('/api/auth/connexion')
        .flush({ detail: 'E-mail ou mot de passe incorrect' }, { status: 401, statusText: 'Unauthorized' });
      await attendre(fixture);

      expect(page.querySelector('[role=alert]')!.textContent).toContain('E-mail ou mot de passe incorrect');
    });

    it('refuse un mot de passe vide sans appeler l\'API', async () => {
      await basculer();
      saisir('prenom@exemple.com');
      await valider();
      http.expectNone('/api/auth/connexion');
      expect(page.querySelector('#mot-de-passe-erreur')!.textContent).toContain('Saisissez votre mot de passe.');
      // Seul le champ fautif est signalé : l'adresse, correcte, n'est pas « invalide ».
      expect(page.querySelector('#mot-de-passe')!.getAttribute('aria-invalid')).toBe('true');
      expect(page.querySelector('#email')!.getAttribute('aria-invalid')).toBeNull();
      expect(document.activeElement!.id).toBe('mot-de-passe');
    });

    it('« Mot de passe oublié ? » demande un lien de réinitialisation', async () => {
      await basculer();
      saisir('prenom@exemple.com');
      const oublie = [...page.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
        b.textContent!.includes('Mot de passe oublié ?'),
      )!;
      oublie.click();
      await attendre(fixture);

      const requete = http.expectOne('/api/auth/lien');
      expect(requete.request.body).toEqual({ email: 'prenom@exemple.com', motif: 'REINITIALISATION' });
      requete.flush({}, { status: 202, statusText: 'Accepted' });
      await attendre(fixture);

      expect(page.querySelector('[role=status]')!.textContent).toContain('Vérifiez votre boîte e-mail');
    });

    it('« Mot de passe oublié ? » exige d\'abord une adresse', async () => {
      await basculer();
      const oublie = [...page.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
        b.textContent!.includes('Mot de passe oublié ?'),
      )!;
      oublie.click();
      await attendre(fixture);
      http.expectNone('/api/auth/lien');
      expect(page.querySelector('#email-erreur')!.textContent).toContain('Saisissez votre adresse e-mail.');
      expect(document.activeElement!.id).toBe('email');
    });

    it('une erreur de l\'API est annoncée dans la région d\'alerte sans marquer l\'adresse invalide', async () => {
      await basculer();
      saisir('prenom@exemple.com');
      saisirMotDePasse('mauvais');
      await valider();
      http
        .expectOne('/api/auth/connexion')
        .flush({ detail: 'E-mail ou mot de passe incorrect' }, { status: 401, statusText: 'Unauthorized' });
      await attendre(fixture);

      expect(page.querySelector('#connexion-erreur')!.getAttribute('role')).toBe('alert');
      expect(page.querySelector('#connexion-erreur')!.textContent).toContain('E-mail ou mot de passe incorrect');
      expect(page.querySelector('#email')!.getAttribute('aria-invalid')).toBeNull();
    });
  });

  describe('focus', () => {
    it('après l\'envoi, le focus passe au message de confirmation (région annoncée et persistante)', async () => {
      const region = page.querySelector('#confirmation-envoi')!;
      expect(region.getAttribute('role')).toBe('status'); // présente avant tout message
      saisir('prenom@exemple.com');
      await valider();
      http.expectOne('/api/auth/lien').flush({}, { status: 202, statusText: 'Accepted' });
      await attendre(fixture);

      expect(page.querySelector('#confirmation-envoi')).toBe(region); // la même région : son contenu a changé
      expect(document.activeElement).toBe(region);
    });

    it('« Utiliser une autre adresse » rend le focus au champ adresse', async () => {
      saisir('prenom@exemple.com');
      await valider();
      http.expectOne('/api/auth/lien').flush({}, { status: 202, statusText: 'Accepted' });
      await attendre(fixture);
      page.querySelector<HTMLButtonElement>('#confirmation-envoi button')!.click();
      await attendre(fixture);

      expect(document.activeElement!.id).toBe('email');
    });
  });

  describe('accessibilité (axe-core)', () => {
    it('le formulaire du lien magique n\'a aucune violation', async () => {
      await verifierAccessibilite(page);
    });

    it('le mode mot de passe n\'a aucune violation', async () => {
      await basculer();
      await verifierAccessibilite(page);
    });

    it('l\'état « Vérifiez votre boîte e-mail » n\'a aucune violation', async () => {
      saisir('prenom@exemple.com');
      await valider();
      http.expectOne('/api/auth/lien').flush({}, { status: 202, statusText: 'Accepted' });
      await attendre(fixture);
      await verifierAccessibilite(page);
    });

    it('un message d\'erreur annoncé n\'a aucune violation', async () => {
      await valider();
      expect(page.querySelector('[role=alert]')).not.toBeNull();
      await verifierAccessibilite(page);
    });
  });
});
