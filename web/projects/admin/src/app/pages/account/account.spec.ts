import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Me } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { vi } from 'vitest';
import { simulateScreen } from '../../testing/screen';
import { Account } from './account';

async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const ME: Me = {
  id: 'u1',
  name: 'Salou Camara',
  initials: 'SC',
  role: 'EDITOR',
  hasPassword: true,
  email: 'salou@exemple.test',
};
const NOW = new Date().toISOString();
const SESSIONS = [
  { id: 'a', device: 'Chrome · Android', lastActivity: NOW, createdAt: NOW, current: true },
  { id: 'b', device: '', lastActivity: NOW, createdAt: NOW, current: false },
];

describe('Account', () => {
  let fixture: ComponentFixture<Account>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Account],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set(ME);
    fixture = TestBed.createComponent(Account);
    page = fixture.nativeElement;
    fixture.detectChanges();
    // `load()` interroge d'abord /api/auth/me : l'utilisateur est déjà posé, la réponse ne l'écrase pas.
    http.expectOne('/api/auth/me').flush(ME);
    await wait(fixture);
    http.expectOne('/api/auth/me/sessions').flush(SESSIONS);
    await wait(fixture);
  });

  afterEach(() => http.verify());

  it('affiche l’identité en lecture seule (nom, e-mail, rôle)', () => {
    expect(page.querySelector<HTMLInputElement>('#account-email')!.value).toBe(
      'salou@exemple.test',
    );
    expect(page.textContent).toContain('Éditeur');
    expect(page.querySelector('#account-name')!.getAttribute('maxlength')).not.toBeNull();
    expect(page.querySelector<HTMLInputElement>('#account-email')!.readOnly).toBe(true);
  });

  it('marque la session courante sans bouton « Fermer »', () => {
    const items = page.querySelectorAll('[aria-labelledby=account-sessions-title] ul > li');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Active');
    expect(items[0].querySelector('button')).toBeNull();
    expect(items[1].querySelector('button')).not.toBeNull();
    expect(items[1].textContent).toContain('Appareil non identifié');
  });

  it('refuse un nom vide sans appeler l’API et annonce l’erreur', async () => {
    const field = page.querySelector<HTMLInputElement>('#account-name')!;
    field.value = '   ';
    field.dispatchEvent(new Event('input'));
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await wait(fixture);
    http.expectNone('/api/auth/me');
    expect(page.querySelector('#account-name-error')!.textContent).toContain('Saisissez votre nom');
    expect(field.getAttribute('aria-invalid')).toBe('true');
  });

  it('renomme puis met à jour l’utilisateur courant', async () => {
    const field = page.querySelector<HTMLInputElement>('#account-name')!;
    field.value = '  Aïcha  ';
    field.dispatchEvent(new Event('input'));
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await wait(fixture);
    const request = http.expectOne('/api/auth/me');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ name: 'Aïcha' });
    request.flush({ ...ME, name: 'Aïcha', initials: 'A' });
    await wait(fixture);
    expect(TestBed.inject(SessionService).user()!.name).toBe('Aïcha');
    expect(page.textContent).toContain('Nom enregistré.');
  });

  it('ferme une session puis recharge la liste', async () => {
    page
      .querySelectorAll<HTMLButtonElement>('[aria-labelledby=account-sessions-title] ul button')[0]
      .click();
    await wait(fixture);
    const request = http.expectOne('/api/auth/me/sessions/b');
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    await wait(fixture);
    http.expectOne('/api/auth/me/sessions').flush([SESSIONS[0]]);
    await wait(fixture);
    expect(page.querySelectorAll('[aria-labelledby=account-sessions-title] ul > li').length).toBe(
      1,
    );
  });

  it('ferme les autres sessions', async () => {
    const button = [...page.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.includes('Fermer les autres'),
    )!;
    button.click();
    await wait(fixture);
    const request = http.expectOne((r) => r.url === '/api/auth/me/sessions');
    expect(request.request.method).toBe('DELETE');
    expect(request.request.params.get('others')).toBe('true');
    request.flush(null, { status: 204, statusText: 'No Content' });
    await wait(fixture);
    http.expectOne('/api/auth/me/sessions').flush([SESSIONS[0]]);
  });

  it('accessibilité (axe-core) : aucune violation', async () => {
    await verifyAccessibility(page);
  });

  describe('sur ordinateur (SPEC 031, US5)', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('grise « Enregistrer » et « Fermer les autres », coche les deux règles', async () => {
      simulateScreen(true);
      const copy = TestBed.createComponent(Account);
      copy.detectChanges();
      await wait(copy);
      http.expectOne('/api/auth/me/sessions').flush([SESSIONS[0]]);
      await wait(copy);
      const view: HTMLElement = copy.nativeElement;
      const button = (text: string) =>
        [...view.querySelectorAll('button')].find((b) => b.textContent!.trim() === text)!;
      const type = async (id: string, value: string) => {
        const field = view.querySelector<HTMLInputElement>(id)!;
        field.value = value;
        field.dispatchEvent(new Event('input'));
        await wait(copy);
      };

      expect(view.textContent).toContain('Contenu et réglages du site');
      expect(button('Enregistrer').getAttribute('aria-disabled')).toBe('true');
      expect(button('Fermer les autres').getAttribute('aria-disabled')).toBe('true');
      await type('#account-name', 'Salou C.');
      expect(button('Enregistrer').getAttribute('aria-disabled')).toBeNull();

      await type('#new-password', '0123456789');
      expect(view.textContent).toContain('Au moins 10 caractères (respecté)');
      expect(view.textContent).toContain('Les deux saisies sont identiques (à respecter)');
      expect(button('Définir le mot de passe').getAttribute('aria-disabled')).toBe('true');
      await type('#confirm-password', '0123456789');
      expect(button('Définir le mot de passe').getAttribute('aria-disabled')).toBeNull();
      await verifyAccessibility(view);
    });
  });
});
