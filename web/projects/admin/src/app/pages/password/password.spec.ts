import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { verifyAccessibility } from '../../testing/axe';
import { simulateScreen } from '../../testing/screen';
import { Password } from './password';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('Password', () => {
  let fixture: ComponentFixture<Password>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Password],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Password);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function enter(value: string) {
    const field = page.querySelector<HTMLInputElement>('#new-password')!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
  }

  function confirm(value: string) {
    const field = page.querySelector<HTMLInputElement>('#confirm-password')!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
  }

  async function validate() {
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await wait(fixture);
  }

  it('accessibilité : libellé lié, nouveau mot de passe, aide et zones tactiles', () => {
    const field = page.querySelector<HTMLInputElement>('#new-password')!;
    expect(page.querySelector('label[for=new-password]')!.textContent).toContain(
      'Nouveau mot de passe',
    );
    expect(field.type).toBe('password');
    expect(field.autocomplete).toBe('new-password');
    expect(page.textContent).toContain('d’au moins 10 caractères');
    expect(page.querySelector('label[for=confirm-password]')!.textContent).toContain('Confirmer');
    expect(field.className).toMatch(/min-h-1[123]/);
    expect(page.querySelector('button[type=submit]')!.className).toMatch(/min-h-1[123]/);
  });

  it("refuse moins de 10 caractères sans appeler l'API", async () => {
    enter('court');
    await validate();
    http.expectNone('/api/auth/me/password');
    expect(page.querySelector('[role=alert]')!.textContent).toContain('au moins 10 caractères');
    expect(page.querySelector('#new-password')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('enregistre le mot de passe puis retourne au tableau de bord', async () => {
    const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    enter('0123456789');
    confirm('0123456789');
    await validate();

    const httpRequest = http.expectOne('/api/auth/me/password');
    expect(httpRequest.request.method).toBe('PUT');
    expect(httpRequest.request.body).toEqual({ password: '0123456789' });
    httpRequest.flush(null, { status: 204, statusText: 'No Content' });
    await wait(fixture);

    expect(navigation).toHaveBeenCalledWith('/');
  });

  it('refuse deux saisies différentes sans appeler l’API', async () => {
    enter('0123456789');
    confirm('0123456780');
    await validate();
    http.expectNone('/api/auth/me/password');
    expect(page.querySelector('[role=alert]')!.textContent).toContain('pas identiques');
  });

  it("affiche l'erreur de l'API", async () => {
    enter('0123456789');
    confirm('0123456789');
    await validate();
    http.expectOne('/api/auth/me/password').flush(
      {
        errors: [
          { field: 'password', message: 'Le mot de passe doit contenir au moins 10 caractères' },
        ],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await wait(fixture);

    expect(page.querySelector('[role=alert]')!.textContent).toContain('au moins 10 caractères');
  });

  it('deux champs différents : message sous le second champ, aucun appel API (FR-007)', async () => {
    enter('0123456789');
    confirm('0123456780');
    await validate();

    http.expectNone('/api/auth/me/password');
    const second = page.querySelector('#confirm-password')!;
    expect(second.getAttribute('aria-invalid')).toBe('true');
    expect(second.getAttribute('aria-describedby')).toBe('password-error');
    expect(page.querySelector('#password-error')!.textContent).toContain('pas identiques');
    expect(document.activeElement).toBe(second);
  });

  it('affiche la solidité sans bloquer l’enregistrement', async () => {
    enter('abcdefghij');
    confirm('abcdefghij');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(page.querySelector('ui-password-strength p')!.textContent).toContain(
      '10 caractères · faible',
    );
    await validate();
    http.expectOne('/api/auth/me/password').flush(null, { status: 204, statusText: 'No Content' });
    await wait(fixture);
  });

  it('quitter sans enregistrer : « Plus tard » ne fait aucun appel, la session reste ouverte', () => {
    http.expectNone('/api/auth/me/password');
    http.expectNone('/api/auth/logout');
    expect(page.querySelector('a[href="/"]')!.textContent).toContain('Plus tard');
  });

  it("« Plus tard » ramène à l'accueil", () => {
    expect(page.querySelector('a')!.getAttribute('href')).toBe('/');
  });

  it('accessibilité (axe-core) : formulaire puis erreur, aucune violation', async () => {
    await verifyAccessibility(page);
    enter('court');
    await validate();
    expect(page.querySelector('[role=alert]')).not.toBeNull();
    await verifyAccessibility(page);
  });

  describe('sur ordinateur (SPEC 031, US2.3)', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('dit « trop court » puis « solide », signale l’écart et grise le bouton', async () => {
      simulateScreen(true);
      const copy = TestBed.createComponent(Password);
      copy.detectChanges();
      const view: HTMLElement = copy.nativeElement;
      const type = async (id: string, value: string) => {
        const field = view.querySelector<HTMLInputElement>(id)!;
        field.value = value;
        field.dispatchEvent(new Event('input'));
        await wait(copy);
      };
      const button = view.querySelector('button[type=submit]')!;

      await type('#new-password', 'court');
      expect(view.textContent).toContain('5 caractères · trop court');
      await type('#new-password', '0123456789');
      expect(view.textContent).toContain('10 caractères · solide');
      await type('#confirm-password', '0123456780');
      expect(view.textContent).toContain('Les deux saisies ne sont pas identiques.');
      expect(button.getAttribute('aria-disabled')).toBe('true');
      view.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      http.expectNone('/api/auth/me/password');
      await type('#confirm-password', '0123456789');
      expect(button.getAttribute('aria-disabled')).toBeNull();
      await verifyAccessibility(view);
    });
  });
});
