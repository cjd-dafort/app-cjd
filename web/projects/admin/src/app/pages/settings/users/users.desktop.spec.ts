import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../../testing/axe';
import { Users } from './users';
import { User } from './users.models';

/** Spec 017, US2 — liste des utilisateurs en tableau à partir de 1024 px (`BO-PC-Parametres`, section Utilisateurs). */
const il = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const admin: User = {
  id: 'u1',
  name: 'Compte Administrateur',
  initials: 'CA',
  email: 'admin@exemple.test',
  role: 'ADMIN',
  status: 'ACTIVE',
  loginMethod: 'LINK',
  lastActivity: il(0.01),
};
const editor: User = {
  id: 'u2',
  name: 'Compte Éditeur',
  initials: 'CE',
  email: 'editeur@exemple.test',
  role: 'EDITOR',
  status: 'ACTIVE',
  loginMethod: 'PASSWORD',
  lastActivity: il(2),
};
const invited: User = {
  id: 'u3',
  name: 'Compte Invité',
  initials: 'CI',
  email: 'invite@exemple.test',
  role: 'EDITOR',
  status: 'INVITED',
  loginMethod: 'LINK',
  lastActivity: null,
};

let resizeScreen: (matches: boolean) => void = () => undefined;

function simulateScreen(wide: boolean) {
  const listeners = new Set<(e: { matches: boolean }) => void>();
  const query = {
    matches: wide,
    media: '(min-width: 64rem)',
    addEventListener: (_: string, l: (e: { matches: boolean }) => void) => listeners.add(l),
    removeEventListener: (_: string, l: (e: { matches: boolean }) => void) => listeners.delete(l),
  };
  vi.stubGlobal('matchMedia', () => query);
  resizeScreen = (matches: boolean) => {
    query.matches = matches;
    listeners.forEach((l) => l({ matches }));
  };
}

describe('Utilisateurs : mise en page desktop', () => {
  let fixture: ComponentFixture<Users>;
  let http: HttpTestingController;
  let page: HTMLElement;

  async function wait() {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function open(wide: boolean) {
    simulateScreen(wide);
    await TestBed.configureTestingModule({
      imports: [Users],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Users);
    page = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/admin/users').flush([admin, editor, invited]);
    await wait();
  }

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('à 1024 px et plus : un tableau aux cinq colonnes, sans liste', async () => {
    await open(true);
    expect(page.querySelector('ul')).toBeNull();
    const headers = [...page.querySelectorAll('table th')].map((th) => th.textContent!.trim());
    expect(headers).toEqual(['Personne', 'Rôle', 'Connexion', 'Dernière activité', 'Action']);
    for (const th of page.querySelectorAll('table th')) {
      expect(th.getAttribute('scope')).toBe('col');
    }
    const rows = page.querySelectorAll('tbody tr[data-user]');
    expect(rows).toHaveLength(3);
    expect(rows[0].textContent).toContain('Compte Administrateur');
    expect(rows[0].textContent).toContain('admin@exemple.test');
    expect(rows[1].textContent).toContain('Mot de passe');
    expect(rows[2].textContent).toContain('Invitation envoyée');
  });

  it('affiche le rappel des trois rôles en pied de tableau', async () => {
    await open(true);
    const text = page.textContent!;
    expect(text).toContain('Administrateur');
    expect(text).toContain('Éditeur');
    expect(text).toContain('Trésorier');
  });

  it('« Gérer » ouvre les mêmes actions que la liste, avec l’état annoncé', async () => {
    await open(true);
    const manage = page.querySelector<HTMLButtonElement>('#line-u2')!;
    expect(manage.textContent).toContain('Gérer');
    expect(manage.getAttribute('aria-expanded')).toBe('false');
    expect(manage.hasAttribute('aria-controls')).toBe(false);

    manage.click();
    await wait();
    expect(manage.getAttribute('aria-expanded')).toBe('true');
    expect(manage.getAttribute('aria-controls')).toBe('actions-u2');
    const panel = page.querySelector('#actions-u2')!;
    expect(panel.textContent).toContain('Passer en administrateur');
    expect(panel.textContent).toContain('Désactiver le compte');
  });

  it('place « + Inviter un membre » dans l’en-tête de carte, avec le même identifiant', async () => {
    await open(true);
    const invite = page.querySelector<HTMLButtonElement>('#button-invite')!;
    expect(invite.textContent).toContain('+ Inviter un membre');
    expect(invite.closest('header')).not.toBeNull();
    invite.click();
    await wait();
    expect(page.querySelector('#form-invitation')).not.toBeNull();
    expect(document.activeElement?.id).toBe('invited-name');
  });

  it('sous 1024 px : liste et aucun tableau', async () => {
    await open(false);
    expect(page.querySelector('table')).toBeNull();
    expect(page.querySelectorAll('li')).toHaveLength(3);
  });

  it('suit le redimensionnement : tableau, liste, tableau, avec la ligne ouverte conservée', async () => {
    await open(true);
    page.querySelector<HTMLButtonElement>('#line-u2')!.click();
    await wait();
    expect(page.querySelector('#actions-u2')).not.toBeNull();

    resizeScreen(false);
    await wait();
    expect(page.querySelector('table')).toBeNull();
    expect(page.querySelectorAll('li')).toHaveLength(3);
    expect(page.querySelector('#actions-u2')).not.toBeNull(); // même ligne ouverte en liste
    expect(page.querySelector('#line-u2')!.getAttribute('aria-expanded')).toBe('true');

    resizeScreen(true);
    await wait();
    expect(page.querySelector('table')).not.toBeNull();
    expect(page.querySelector('ul')).toBeNull();
    expect(page.querySelector('#actions-u2')).not.toBeNull();
  });

  it('est accessible (axe) en tableau', async () => {
    await open(true);
    await verifyAccessibility(page);
  });
});
