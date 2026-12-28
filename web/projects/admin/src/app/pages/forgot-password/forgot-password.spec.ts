import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { simulateScreen } from '../../testing/screen';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { ForgotPassword } from './forgot-password';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('Mot de passe oublié', () => {
  let fixture: ComponentFixture<ForgotPassword>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ForgotPassword],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ForgotPassword);
    page = fixture.nativeElement;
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

  async function submit() {
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await wait(fixture);
  }

  it("l'étape 1 exige une adresse e-mail", async () => {
    await submit();

    http.expectNone('/api/auth/link');
    expect(page.querySelector('#email-error')!.textContent).toContain(
      'Saisissez une adresse e-mail valide.',
    );
    expect(page.querySelector('#email')!.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement!.id).toBe('email');
  });

  it('une réponse 202 mène à « Vérifiez votre boîte e-mail », annoncé et focalisé', async () => {
    enter('prenom@exemple.com');
    await submit();

    const request = http.expectOne('/api/auth/link');
    expect(request.request.body).toEqual({
      email: 'prenom@exemple.com',
      reason: 'PASSWORD_RESET',
    });
    request.flush({}, { status: 202, statusText: 'Accepted' });
    await wait(fixture);

    const status = page.querySelector('[role=status]')!;
    expect(status.textContent).toContain('Vérifiez votre boîte e-mail');
    expect(status.textContent).toContain('valable 15 minutes');
    expect(document.activeElement).toBe(status);
    expect(page.querySelector('form')).toBeNull();
  });

  it("l'écran est identique avec ou sans compte (aucune distinction côté client)", async () => {
    const texts: string[] = [];
    for (const address of ['connu@exemple.com', 'inconnu@exemple.com']) {
      const copy = TestBed.createComponent(ForgotPassword);
      copy.detectChanges();
      const copyPage: HTMLElement = copy.nativeElement;
      const field = copyPage.querySelector<HTMLInputElement>('#email')!;
      field.value = address;
      field.dispatchEvent(new Event('input'));
      copyPage.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await wait(copy);
      http.expectOne('/api/auth/link').flush({}, { status: 202, statusText: 'Accepted' });
      await wait(copy);
      texts.push(copyPage.querySelector('[role=status]')!.textContent!.trim());
    }
    expect(texts[0]).toBe(texts[1]);
    expect(texts[0]).toContain('Si un compte existe pour cette adresse');
  });

  it("annonce l'erreur quand la limite par IP est atteinte (429)", async () => {
    enter('prenom@exemple.com');
    await submit();
    http.expectOne('/api/auth/link').flush({}, { status: 429, statusText: 'Too Many Requests' });
    await wait(fixture);

    expect(page.querySelector('#forgot-error')!.getAttribute('role')).toBe('alert');
    expect(page.querySelector('#forgot-error')!.textContent).toContain('Trop de tentatives');
  });

  it('propose le retour à la connexion', () => {
    expect(page.querySelector('a[href="/login"]')!.textContent).toContain('Retour à la connexion');
  });

  it('accessibilité (axe-core) : demande, erreur puis lien envoyé', async () => {
    await verifyAccessibility(page);
    await submit();
    await verifyAccessibility(page);
    enter('prenom@exemple.com');
    await submit();
    http.expectOne('/api/auth/link').flush({}, { status: 202, statusText: 'Accepted' });
    await wait(fixture);
    await verifyAccessibility(page);
  });

  describe('sur ordinateur (SPEC 031)', () => {
    afterEach(() => vi.unstubAllGlobals());

    async function sent() {
      simulateScreen(true);
      const copy = TestBed.createComponent(ForgotPassword);
      copy.detectChanges();
      const view: HTMLElement = copy.nativeElement;
      const field = view.querySelector<HTMLInputElement>('#email')!;
      field.value = 'prenom@exemple.com';
      field.dispatchEvent(new Event('input'));
      view.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await wait(copy);
      http.expectOne('/api/auth/link').flush({}, { status: 202, statusText: 'Accepted' });
      await wait(copy);
      return { copy, view, button: view.querySelector<HTMLButtonElement>('[role=status] button')! };
    }

    it('« J’ai ouvert le lien » mène au choix du mot de passe une fois connecté', async () => {
      const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      const { copy, button } = await sent();
      expect(button.textContent).toContain('J’ai ouvert le lien');
      button.click();
      await wait(copy);
      http.expectOne('/api/auth/me').flush({ id: 'u1', name: 'A', initials: 'A', role: 'EDITOR' });
      await wait(copy);
      expect(navigation).toHaveBeenCalledWith('/new-password');
    });

    it('sans session ouverte, le dit et reste sur l’écran', async () => {
      const { copy, view, button } = await sent();
      button.click();
      await wait(copy);
      http.expectOne('/api/auth/me').flush(null, { status: 401, statusText: 'Unauthorized' });
      await wait(copy);
      expect(view.textContent).toContain('Ouvrez le lien reçu par e-mail sur cet appareil.');
    });
  });
});
