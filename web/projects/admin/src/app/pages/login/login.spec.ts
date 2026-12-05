import { SessionService } from '../../auth/session.service';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { verifyAccessibility } from '../../testing/axe';
import { Login } from './login';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('Connexion', () => {
  let fixture: ComponentFixture<Login>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Login);
    page = fixture.nativeElement;
    // Session déjà interrogée (« non connecté ») : les envois l'attendent pour le cookie XSRF-TOKEN.
    const session = TestBed.inject(SessionService).load();
    http.expectOne('/api/auth/me').flush(null, { status: 401, statusText: 'Unauthorized' });
    await session;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function enter(address: string) {
    const field = page.querySelector<HTMLInputElement>('#email')!;
    field.value = address;
    field.dispatchEvent(new Event('input'));
  }

  function enterPassword(password: string) {
    const field = page.querySelector<HTMLInputElement>('#password')!;
    field.value = password;
    field.dispatchEvent(new Event('input'));
  }

  async function toggle() {
    const toggle = [...page.querySelectorAll<HTMLButtonElement>('button[type=button]')].find((b) =>
      /Utiliser un mot de passe|Recevoir un lien par e-mail/.test(b.textContent!),
    )!;
    toggle.click();
    await wait(fixture);
  }

  async function validate() {
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await wait(fixture);
  }

  it('affiche le formulaire de la maquette', () => {
    expect(page.querySelector('h1')!.textContent).toContain('Connexion');
    expect(page.textContent).toContain('Backoffice du C.J.D');
    expect(page.textContent).toContain('Accès réservé aux membres du bureau.');
    expect(page.querySelector('button[type=submit]')!.textContent).toContain(
      'Recevoir un lien de connexion',
    );
  });

  it('accessibilité : le champ a un libellé, un type e-mail et une autocomplétion', () => {
    const field = page.querySelector<HTMLInputElement>('#email')!;
    expect(page.querySelector('label[for=email]')!.textContent).toContain('Adresse e-mail');
    expect(field.type).toBe('email');
    expect(field.autocomplete).toBe('email');
    // zones tactiles d'au moins 44 px (min-h-11 = 44 px, min-h-12 = 48 px)
    expect(field.className).toMatch(/min-h-1[12]/);
    expect(page.querySelector('button[type=submit]')!.className).toMatch(/min-h-1[12]/);
  });

  it("envoie l'adresse puis affiche « Vérifiez votre boîte e-mail »", async () => {
    enter('  prenom@exemple.com ');
    await validate();

    const httpRequest = http.expectOne('/api/auth/link');
    expect(httpRequest.request.body).toEqual({ email: 'prenom@exemple.com' });
    httpRequest.flush({ message: 'ok' }, { status: 202, statusText: 'Accepted' });
    await wait(fixture);

    const state = page.querySelector('[role=status]')!;
    expect(state.textContent).toContain('Vérifiez votre boîte e-mail');
    expect(state.textContent).toContain('Il est valable 15 minutes.');
    expect(page.querySelector('form')).toBeNull();
  });

  it('« Utiliser une autre adresse » ramène au formulaire', async () => {
    enter('prenom@exemple.com');
    await validate();
    http.expectOne('/api/auth/link').flush({}, { status: 202, statusText: 'Accepted' });
    await wait(fixture);

    page.querySelector<HTMLButtonElement>('[role=status] button')!.click();
    await wait(fixture);

    expect(page.querySelector('form')).not.toBeNull();
  });

  it("refuse une adresse vide sans appeler l'API", async () => {
    await validate();
    http.expectNone('/api/auth/link');
    expect(page.querySelector('#email-error')!.textContent).toContain(
      'Saisissez votre adresse e-mail.',
    );
    expect(page.querySelector('#email')!.getAttribute('aria-invalid')).toBe('true');
    expect(page.querySelector('#email')!.getAttribute('aria-describedby')).toBe('email-error');
    expect(document.activeElement!.id).toBe('email'); // le focus va au champ fautif
  });

  it('affiche un message clair quand la limite est atteinte (429)', async () => {
    enter('prenom@exemple.com');
    await validate();
    http.expectOne('/api/auth/link').flush(null, { status: 429, statusText: 'Too Many Requests' });
    await wait(fixture);

    expect(page.querySelector('[role=alert]')!.textContent).toContain('Trop de tentatives');
    expect(page.querySelector('form')).not.toBeNull();
  });

  describe('par mot de passe', () => {
    it('« Utiliser un mot de passe » affiche le champ, le libellé « Se connecter » et « Mot de passe oublié ? »', async () => {
      expect(page.querySelector('#password')).toBeNull();
      expect(page.textContent).toContain('Utiliser un mot de passe');

      await toggle();

      const field = page.querySelector<HTMLInputElement>('#password')!;
      expect(field.type).toBe('password');
      expect(field.autocomplete).toBe('current-password');
      expect(page.querySelector('label[for=password]')!.textContent).toContain('Mot de passe');
      expect(page.querySelector('button[type=submit]')!.textContent).toContain('Se connecter');
      expect(page.textContent).toContain('Mot de passe oublié ?');
      expect(page.textContent).toContain('Recevoir un lien par e-mail');
    });

    it('revient au lien magique avec « Recevoir un lien par e-mail »', async () => {
      await toggle();
      await toggle();
      expect(page.querySelector('#password')).toBeNull();
      expect(page.querySelector('button[type=submit]')!.textContent).toContain(
        'Recevoir un lien de connexion',
      );
    });

    it('se connecte puis ouvre le tableau de bord', async () => {
      const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      await toggle();
      enter('prenom@exemple.com');
      enterPassword('un-bon-password');
      await validate();

      const httpRequest = http.expectOne('/api/auth/login');
      expect(httpRequest.request.body).toEqual({
        email: 'prenom@exemple.com',
        password: 'un-bon-password',
      });
      httpRequest.flush({
        user: { id: 'u1', name: 'A', initials: 'A', role: 'EDITOR', hasPassword: true },
        destination: 'DASHBOARD',
      });
      await wait(fixture);

      expect(navigation).toHaveBeenCalledWith('/');
    });

    it('affiche « E-mail ou mot de passe incorrect » sans dire lequel est faux', async () => {
      await toggle();
      enter('prenom@exemple.com');
      enterPassword('mauvais');
      await validate();
      http
        .expectOne('/api/auth/login')
        .flush(
          { detail: 'E-mail ou mot de passe incorrect' },
          { status: 401, statusText: 'Unauthorized' },
        );
      await wait(fixture);

      expect(page.querySelector('[role=alert]')!.textContent).toContain(
        'E-mail ou mot de passe incorrect',
      );
    });

    it("refuse un mot de passe vide sans appeler l'API", async () => {
      await toggle();
      enter('prenom@exemple.com');
      await validate();
      http.expectNone('/api/auth/login');
      expect(page.querySelector('#password-error')!.textContent).toContain(
        'Saisissez votre mot de passe.',
      );
      // Seul le champ fautif est signalé : l'adresse, correcte, n'est pas « invalide ».
      expect(page.querySelector('#password')!.getAttribute('aria-invalid')).toBe('true');
      expect(page.querySelector('#email')!.getAttribute('aria-invalid')).toBeNull();
      expect(document.activeElement!.id).toBe('password');
    });

    it('« Mot de passe oublié ? » demande un lien de réinitialisation', async () => {
      await toggle();
      enter('prenom@exemple.com');
      const forgotten = [...page.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
        b.textContent!.includes('Mot de passe oublié ?'),
      )!;
      forgotten.click();
      await wait(fixture);

      const httpRequest = http.expectOne('/api/auth/link');
      expect(httpRequest.request.body).toEqual({
        email: 'prenom@exemple.com',
        reason: 'PASSWORD_RESET',
      });
      httpRequest.flush({}, { status: 202, statusText: 'Accepted' });
      await wait(fixture);

      expect(page.querySelector('[role=status]')!.textContent).toContain(
        'Vérifiez votre boîte e-mail',
      );
    });

    it("« Mot de passe oublié ? » exige d'abord une adresse", async () => {
      await toggle();
      const forgotten = [...page.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
        b.textContent!.includes('Mot de passe oublié ?'),
      )!;
      forgotten.click();
      await wait(fixture);
      http.expectNone('/api/auth/link');
      expect(page.querySelector('#email-error')!.textContent).toContain(
        'Saisissez votre adresse e-mail.',
      );
      expect(document.activeElement!.id).toBe('email');
    });

    it("une erreur de l'API est annoncée dans la région d'alerte sans marquer l'adresse invalide", async () => {
      await toggle();
      enter('prenom@exemple.com');
      enterPassword('mauvais');
      await validate();
      http
        .expectOne('/api/auth/login')
        .flush(
          { detail: 'E-mail ou mot de passe incorrect' },
          { status: 401, statusText: 'Unauthorized' },
        );
      await wait(fixture);

      expect(page.querySelector('#login-error')!.getAttribute('role')).toBe('alert');
      expect(page.querySelector('#login-error')!.textContent).toContain(
        'E-mail ou mot de passe incorrect',
      );
      expect(page.querySelector('#email')!.getAttribute('aria-invalid')).toBeNull();
    });
  });

  describe('focus', () => {
    it("après l'envoi, le focus passe au message de confirmation (région annoncée et persistante)", async () => {
      const region = page.querySelector('#confirmation-upload')!;
      expect(region.getAttribute('role')).toBe('status'); // présente avant tout message
      enter('prenom@exemple.com');
      await validate();
      http.expectOne('/api/auth/link').flush({}, { status: 202, statusText: 'Accepted' });
      await wait(fixture);

      expect(page.querySelector('#confirmation-upload')).toBe(region); // la même région : son contenu a changé
      expect(document.activeElement).toBe(region);
    });

    it('« Utiliser une autre adresse » rend le focus au champ adresse', async () => {
      enter('prenom@exemple.com');
      await validate();
      http.expectOne('/api/auth/link').flush({}, { status: 202, statusText: 'Accepted' });
      await wait(fixture);
      page.querySelector<HTMLButtonElement>('#confirmation-upload button')!.click();
      await wait(fixture);

      expect(document.activeElement!.id).toBe('email');
    });
  });

  describe('accessibilité (axe-core)', () => {
    it("le formulaire du lien magique n'a aucune violation", async () => {
      await verifyAccessibility(page);
    });

    it("le mode mot de passe n'a aucune violation", async () => {
      await toggle();
      await verifyAccessibility(page);
    });

    it("l'état « Vérifiez votre boîte e-mail » n'a aucune violation", async () => {
      enter('prenom@exemple.com');
      await validate();
      http.expectOne('/api/auth/link').flush({}, { status: 202, statusText: 'Accepted' });
      await wait(fixture);
      await verifyAccessibility(page);
    });

    it("un message d'erreur annoncé n'a aucune violation", async () => {
      await validate();
      expect(page.querySelector('[role=alert]')).not.toBeNull();
      await verifyAccessibility(page);
    });
  });
});
