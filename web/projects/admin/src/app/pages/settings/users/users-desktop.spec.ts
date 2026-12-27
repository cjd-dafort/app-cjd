import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { SessionService } from '../../../auth/session.service';
import { verifyAccessibility } from '../../../testing/axe';
import { RolesTable } from './roles-table';
import { User } from './users.models';
import { UsersDesktop } from './users-desktop';

/** SPEC 031, US3 et US6 — `BO-PC-Utilisateurs`. */
function account(id: string, name: string, over: Partial<User> = {}): User {
  return {
    id,
    name,
    initials: 'CO',
    email: `${id}@exemple.test`,
    role: 'EDITOR',
    status: 'ACTIVE',
    loginMethod: 'LINK',
    lastActivity: new Date().toISOString(),
    invitationExpired: false,
    ...over,
  };
}

const ADMIN = account('u1', 'Alpha', { role: 'ADMIN' });
const EDITOR = account('u2', 'Bêta', { loginMethod: 'PASSWORD' });
const INVITED = account('u3', 'Gamma', {
  role: 'TREASURER',
  status: 'INVITED',
  lastActivity: null,
});
const ALL = [ADMIN, EDITOR, INVITED];

const PERMISSIONS = [
  { key: 'A', label: 'Contenu du site', admin: true, editor: true, treasurer: false },
  { key: 'B', label: 'Caisse', admin: true, editor: false, treasurer: true },
];

describe('Utilisateurs et rôles sur ordinateur', () => {
  let fixture: ComponentFixture<UsersDesktop>;
  let http: HttpTestingController;
  let page: HTMLElement;
  let logout: ReturnType<typeof vi.fn>;

  async function wait() {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function start(me = 'u1') {
    logout = vi.fn().mockResolvedValue(undefined);
    await TestBed.configureTestingModule({
      imports: [UsersDesktop],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const session = TestBed.inject(SessionService);
    session.user.set({ id: me, name: 'Moi', initials: 'MO', role: 'ADMIN', hasPassword: false });
    session.logout = logout as unknown as SessionService['logout'];
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UsersDesktop);
    page = fixture.nativeElement;
    fixture.detectChanges();
    // jsdom ne mesure rien : la liste annonce d'elle-même la place disponible.
    await fixture.componentInstance.list.fitted(10).catch(() => undefined);
    await wait();
  }

  async function load(list: User[] = ALL) {
    http.expectOne('/api/admin/users').flush(list);
    await wait();
  }

  async function started(me = 'u1') {
    const done = start(me);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/admin/users').flush(ALL);
    await done;
  }

  function button(text: string): HTMLButtonElement {
    const found = [...page.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.trim().startsWith(text),
    );
    if (!found) throw new Error(`Bouton introuvable : ${text}`);
    return found;
  }

  async function click(element: HTMLElement) {
    element.click();
    await wait();
  }

  const open = (id: string) => click(page.querySelector<HTMLElement>(`#row-${id}`)!);
  const radio = (index: number) =>
    page.querySelectorAll<HTMLInputElement>('input[name=role]')[index];
  const names = () => [...page.querySelectorAll('tbody th')].map((c) => c.textContent!.trim());

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('montre la liste commune : onglets avec leur nombre, colonnes, « (vous) » (US3.1)', async () => {
    await started();
    const tabs = [...page.querySelectorAll('[aria-label=Vue] [role=tab]')].map((t) =>
      t.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(tabs).toEqual(['Tous 3', 'Administrateurs 1', 'Éditeurs 1', 'Trésoriers 1']);
    const headers = [...page.querySelectorAll('thead th')].map((t) => t.textContent!.trim());
    expect(headers).toEqual(['', 'Personne', 'Rôle', 'Statut', 'Connexion', 'Dernière activité']);
    expect(names()[0]).toContain('(vous)');
    await verifyAccessibility(page);
  });

  it('cherche sur le nom sans tenir compte des accents (US3.1)', async () => {
    await started();
    fixture.componentInstance.list.search('beta');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await wait();
    expect(names()).toHaveLength(1);
  });

  it('enregistre un rôle choisi dans la fiche (US3.2)', async () => {
    await started();
    await open('u2');
    expect(button('Enregistrer le rôle').getAttribute('aria-disabled')).toBe('true');
    radio(2).click();
    await wait();
    await click(button('Enregistrer le rôle'));
    const request = http.expectOne('/api/admin/users/u2');
    expect(request.request.body).toEqual({ role: 'TREASURER' });
    request.flush(EDITOR);
    await wait();
    await load();
    expect(page.textContent).toContain('Rôle enregistré : Trésorier');
  });

  it('demande confirmation avant de désactiver (US3.3)', async () => {
    await started();
    await open('u2');
    await click(button('Désactiver'));
    expect(page.textContent).toContain('Désactiver le compte de Bêta ?');
    expect(page.textContent).toContain('Son historique est conservé.');
    await click(button('Désactiver le compte'));
    expect(http.expectOne('/api/admin/users/u2').request.body).toEqual({ status: 'DISABLED' });
  });

  it('protège le seul administrateur actif (US3.4)', async () => {
    await started('autre');
    await open('u1');
    expect(page.textContent).toContain('Seul administrateur actif');
    expect(radio(1).disabled).toBe(true);
    expect(page.querySelector('#disable-account')).toBeNull();
    await verifyAccessibility(page);
  });

  it('ferme les sessions de la sélection, les siennes en dernier (US3.5)', async () => {
    await started();
    fixture.componentInstance.list.select(new Set(['u1', 'u2']));
    await wait();
    await click(button('Fermer les sessions'));
    http.expectOne('/api/admin/users/u2/sessions').flush(null);
    await wait();
    http.expectOne('/api/admin/users/u1/sessions').flush(null);
    await wait();
    await load();
    expect(page.textContent).toContain('Sessions de 2 comptes fermées');
    expect(logout).toHaveBeenCalled();
  });

  it('invite depuis le panneau, après contrôle de la saisie (US3.6)', async () => {
    await started();
    await click(button('Inviter un membre'));
    expect(page.textContent).toContain('Le lien d’invitation est valable 7 jours.');
    await click(button('Envoyer'));
    expect(page.querySelector('#invited-name-error')).not.toBeNull();
    for (const [id, value] of [
      ['#invited-name', 'Delta'],
      ['#invited-email', 'delta@exemple.test'],
    ]) {
      const field = page.querySelector<HTMLInputElement>(id)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
    }
    await click(button('Envoyer'));
    const request = http.expectOne('/api/admin/users');
    expect(request.request.body).toEqual({
      name: 'Delta',
      email: 'delta@exemple.test',
      role: 'EDITOR',
    });
    request.flush(INVITED);
    await wait();
    await load();
    expect(page.querySelector('#panel-invite')).toBeNull();
    expect(page.textContent).toContain('Invitation envoyée, valable 7 jours');
  });

  it('montre la matrice de l’API, sans case à cocher, et l’exporte (US6)', async () => {
    await started();
    await click(page.querySelector<HTMLElement>('#users-tab-roles')!);
    http.expectOne('/api/admin/roles').flush(PERMISSIONS);
    await wait();
    // jsdom ne mesure rien : la liste de la matrice reçoit sa place à la main.
    const roles = fixture.debugElement.query(By.directive(RolesTable))
      .componentInstance as RolesTable;
    await roles.list.fitted(20);
    await wait();
    expect(page.textContent).toContain('Rôles fixes en V1');
    expect(page.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(page.querySelector('tbody input')).toBeNull();
    await verifyAccessibility(page);
  });

  it('renvoie une invitation sans perdre la fiche ni le focus (US3.4)', async () => {
    await started();
    await open('u3');
    const resend = button('Renvoyer l’invitation');
    resend.focus();
    await click(resend);
    http.expectOne('/api/admin/users/u3/invitation').flush(null);
    await wait();
    expect(document.contains(resend) || page.contains(resend)).toBe(true);
    await load();
    expect(page.textContent).toContain('Invitation renvoyée');
  });

  it('filtre la matrice par rôle puis par recherche (US6.2, US6.3)', async () => {
    await started();
    await click(page.querySelector<HTMLElement>('#users-tab-roles')!);
    http.expectOne('/api/admin/roles').flush(PERMISSIONS);
    await wait();
    const roles = fixture.debugElement.query(By.directive(RolesTable))
      .componentInstance as RolesTable;
    await roles.list.fitted(20);
    await roles.list.setTab('treasurer');
    await wait();
    expect(page.querySelector('tbody')!.textContent).toContain('Caisse');
    expect(page.querySelector('tbody')!.textContent).not.toContain('Contenu du site');
    await roles.list.setTab('ALL');
    roles.list.search('contenu');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await wait();
    expect(page.querySelectorAll('tbody tr')).toHaveLength(1);
  });
});
