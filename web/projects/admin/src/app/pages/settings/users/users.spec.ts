import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../../../auth/session.service';
import { verifyAccessibility } from '../../../testing/axe';
import { simulateScreen } from '../../../testing/screen';
import { Users } from './users';
import { User } from './users.models';

/** SPEC 001.3 — Utilisateurs et rôles (`BO-PC-Utilisateurs`, `BO-Mobile-Utilisateurs`). */
const il = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

function account(over: Partial<User>): User {
  return {
    id: 'x',
    name: 'Compte',
    initials: 'CO',
    email: 'compte@exemple.test',
    role: 'EDITOR',
    status: 'ACTIVE',
    loginMethod: 'LINK',
    lastActivity: il(2),
    invitationExpired: false,
    ...over,
  };
}

const admin = account({
  id: 'u1',
  name: 'Compte Administrateur',
  initials: 'CA',
  role: 'ADMIN',
  lastActivity: il(0.01),
});
const editor = account({
  id: 'u2',
  name: 'Compte Éditeur',
  initials: 'CE',
  loginMethod: 'PASSWORD',
});
const invited = account({
  id: 'u3',
  name: 'Compte Invité',
  initials: 'CI',
  status: 'INVITED',
  lastActivity: null,
});
const expired = account({
  id: 'u4',
  name: 'Compte Expiré',
  initials: 'CX',
  status: 'INVITED',
  lastActivity: null,
  invitationExpired: true,
});
const treasurer = account({
  id: 'u5',
  name: 'Compte Trésorier',
  initials: 'CT',
  role: 'TREASURER',
});
const off = account({ id: 'u6', name: 'Compte Désactivé', initials: 'CD', status: 'DISABLED' });
const ALL = [admin, editor, invited, expired, treasurer, off];

/** Comme l'API : 12 permissions, l'administrateur les a toutes. */
const PERMISSIONS = [
  { key: 'SITE_CONTENT', label: 'Contenu du site', admin: true, editor: true, treasurer: false },
  {
    key: 'HOME_CONTENT',
    label: 'Accroche et constat',
    admin: true,
    editor: false,
    treasurer: false,
  },
  ...Array.from({ length: 10 }, (_, i) => ({
    key: `P${i}`,
    label: `Permission ${i}`,
    admin: true,
    editor: false,
    treasurer: false,
  })),
];

describe('Utilisateurs et rôles', () => {
  let fixture: ComponentFixture<Users>;
  let http: HttpTestingController;
  let page: HTMLElement;
  let logout: ReturnType<typeof vi.fn>;

  async function wait() {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function start(wide: boolean, list: User[] = ALL, me = 'u1') {
    simulateScreen(wide);
    logout = vi.fn().mockResolvedValue(undefined);
    await TestBed.configureTestingModule({
      imports: [Users],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const session = TestBed.inject(SessionService);
    session.user.set({ id: me, name: 'Moi', initials: 'MO', role: 'ADMIN', hasPassword: false });
    session.logout = logout as unknown as SessionService['logout'];
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Users);
    page = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/admin/users').flush(list);
    await wait();
  }

  function button(text: string, root: ParentNode = page): HTMLButtonElement {
    const found = [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.trim().startsWith(text),
    );
    if (!found) throw new Error(`Bouton introuvable : ${text}`);
    return found;
  }

  async function click(b: HTMLElement) {
    b.click();
    await wait();
  }

  async function reload(list: User[] = ALL) {
    http.expectOne('/api/admin/users').flush(list);
    await wait();
  }

  async function openRoles() {
    await click(page.querySelector<HTMLElement>('#users-tab-roles')!);
    http.expectOne('/api/admin/roles').flush(PERMISSIONS);
    await wait();
  }

  function rows(): string[] {
    return [...page.querySelectorAll<HTMLElement>('[data-user]')].map((r) => r.textContent!);
  }

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  describe('US1 — voir et filtrer les comptes', () => {
    it('montre les trois statuts et signale une invitation expirée', async () => {
      await start(false);
      const all = rows().join('|');
      expect(all).toContain('Invitation envoyée');
      expect(all).toContain('Désactivé');
      const expiredRow = rows().find((r) => r.includes('Compte Expiré'))!;
      expect(expiredRow).toContain('expirée');
      expect(rows().find((r) => r.includes('Compte Invité'))!).not.toContain('expirée');
    });

    it('filtre par rôle puis par invitation, avec un état vide', async () => {
      await start(false);
      await click(button('Trésoriers'));
      expect(rows()).toHaveLength(1);
      expect(button('Trésoriers').getAttribute('aria-pressed')).toBe('true');
      await click(button('Invitations'));
      expect(rows().map((r) => r.includes('Invité') || r.includes('Expiré'))).toEqual([true, true]);
      await click(button('Administrateurs'));
      expect(rows()).toHaveLength(1);
      fixture.componentInstance.users.set([editor]);
      fixture.detectChanges();
      expect(page.textContent).toContain('Aucun compte pour ce filtre.');
    });

    it('rappelle le nombre d’administrateurs actifs', async () => {
      await start(false);
      expect(page.textContent).toContain(
        '1 administrateur actif · il doit toujours en rester au moins un.',
      );
    });

    it('affiche une liste en lignes sur mobile', async () => {
      await start(false);
      expect(page.querySelector('table')).toBeNull();
      expect(page.querySelectorAll('li [data-user]')).toHaveLength(6);
      expect(rows()[0]).toContain('Lien par e-mail');
      await verifyAccessibility(page);
    });
  });

  describe('US2 — inviter un membre', () => {
    it('ouvre le panneau, exige nom et e-mail, puis envoie l’invitation', async () => {
      await start(false);
      await click(button('Inviter un membre'));
      const panel = page.querySelector('#dialog-invite')!;
      expect(panel.textContent).not.toContain('Pas d’inscription libre'); // maquette : texte sous « Gérer le compte »
      expect(panel.textContent).toContain('Le lien d’invitation est valable 7 jours.');
      expect(panel.querySelectorAll('[role="radio"]')).toHaveLength(3);

      await click(button('Envoyer l’invitation', panel));
      expect(page.querySelector('#invited-name-error')!.textContent).toContain('Saisissez le nom');

      const name = page.querySelector<HTMLInputElement>('#invited-name')!;
      const email = page.querySelector<HTMLInputElement>('#invited-email')!;
      name.value = 'Nouveau Membre';
      name.dispatchEvent(new Event('input'));
      email.value = 'nouveau@exemple.test';
      email.dispatchEvent(new Event('input'));
      await click(page.querySelector<HTMLElement>('#invite-role-TREASURER')!);
      await click(button('Envoyer l’invitation', panel));

      const request = http.expectOne('/api/admin/users');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({
        name: 'Nouveau Membre',
        email: 'nouveau@exemple.test',
        role: 'TREASURER',
      });
      request.flush(invited);
      await wait();
      await reload();
      expect(page.querySelector<HTMLDialogElement>('#dialog-invite')!.open).toBeFalsy();
      expect(page.textContent).toContain('Invitation envoyée : le lien est valable 7 jours.');
    });

    it('affiche le refus de l’API (adresse déjà utilisée)', async () => {
      await start(false);
      await click(button('Inviter un membre'));
      const c = fixture.componentInstance;
      c.name.set('X');
      c.email.set('compte@exemple.test');
      await click(button('Envoyer l’invitation'));
      http
        .expectOne('/api/admin/users')
        .flush(
          { detail: 'Cette adresse e-mail est déjà utilisée.' },
          { status: 409, statusText: 'Conflict' },
        );
      await wait();
      expect(page.querySelector('[role="alert"]')!.textContent).toContain('déjà utilisée');
      expect(page.querySelector('#dialog-invite')).not.toBeNull();
    });
  });

  describe('US3 — gérer un compte', () => {
    async function manage(name: string) {
      await click(
        [...page.querySelectorAll<HTMLElement>('button[data-user]')].find((b) =>
          b.textContent!.includes(name),
        )!,
      );
    }

    it('change le rôle d’un éditeur', async () => {
      await start(false);
      await manage('Compte Éditeur');
      const panel = page.querySelector('#dialog-manage')!;
      expect(panel.textContent).toContain('Gérer le compte');
      expect(panel.textContent).not.toContain('Renvoyer l’invitation');
      await click(page.querySelector<HTMLElement>('#manage-role-TREASURER')!);
      await click(button('Enregistrer le rôle', panel));
      const request = http.expectOne('/api/admin/users/u2');
      expect(request.request.body).toEqual({ role: 'TREASURER' });
      request.flush(editor);
      await wait();
      await reload();
      expect(page.textContent).toContain('ses sessions sont fermées');
    });

    it('ferme toutes les sessions d’un compte', async () => {
      await start(false);
      await manage('Compte Éditeur');
      await click(button('Fermer toutes ses sessions'));
      const request = http.expectOne('/api/admin/users/u2/sessions');
      expect(request.request.method).toBe('DELETE');
      request.flush(null);
      await wait();
      await reload();
      expect(page.textContent).toContain('Toutes les sessions de Compte Éditeur sont fermées.');
      expect(logout).not.toHaveBeenCalled();
    });

    it('déconnecte l’administrateur qui ferme ses propres sessions', async () => {
      const second = account({ id: 'u9', name: 'Second Admin', role: 'ADMIN' });
      await start(false, [admin, second]);
      await manage('Compte Administrateur');
      await click(button('Fermer toutes ses sessions'));
      http.expectOne('/api/admin/users/u1/sessions').flush(null);
      await wait();
      await reload([admin, second]);
      expect(logout).toHaveBeenCalled();
    });

    it('renvoie l’invitation d’un compte invité', async () => {
      await start(false);
      await manage('Compte Expiré');
      await click(button('Renvoyer l’invitation'));
      http.expectOne('/api/admin/users/u4/invitation').flush(null);
      await wait();
      await reload();
      expect(page.textContent).toContain('l’ancien lien ne fonctionne plus');
    });

    it('désactive après confirmation, puis réactive', async () => {
      await start(false);
      await manage('Compte Éditeur');
      await click(button('Désactiver le compte'));
      expect(page.querySelector('[role="alertdialog"]')!.textContent).toContain(
        'Désactiver Compte Éditeur ?',
      );
      await click(button('Désactiver', page.querySelector('[role="alertdialog"]')!));
      const request = http.expectOne('/api/admin/users/u2');
      expect(request.request.body).toEqual({ status: 'DISABLED' });
      request.flush(editor);
      await wait();
      await reload([admin, { ...editor, status: 'DISABLED' }]);
      await click(button('Réactiver le compte'));
      expect(http.expectOne('/api/admin/users/u2').request.body).toEqual({ status: 'ACTIVE' });
    });

    it('bloque le rôle et la désactivation du seul administrateur actif, avec l’explication', async () => {
      // Vu par un autre administrateur que lui (sur son propre compte, « Désactiver » n'est pas proposé).
      await start(false, ALL, 'u-other');
      await manage('Compte Administrateur');
      const panel = page.querySelector('#dialog-manage')!;
      expect(panel.textContent).toContain('C’est le seul administrateur actif');
      const radios = [...panel.querySelectorAll('[role="radio"]')];
      expect(radios.every((r) => r.getAttribute('aria-disabled') === 'true')).toBe(true);
      const disable = button('Désactiver le compte', panel);
      expect(disable.getAttribute('aria-disabled')).toBe('true');
      await click(disable);
      expect(page.querySelector('[role="alertdialog"]')).toBeNull();
      await verifyAccessibility(page);
    });

    it('ouvre « Gérer le compte » en fenêtre sur mobile', async () => {
      await start(false);
      await click(
        Array.from(page.querySelectorAll<HTMLElement>('button[data-user]')).find((b) =>
          b.textContent!.includes('Compte Éditeur'),
        )!,
      );
      const dialog = page.querySelector('#dialog-manage')!;
      expect(dialog.textContent).toContain('Fermer toutes ses sessions');
    });
  });

  describe('US4 — rôles et permissions', () => {
    it('affiche la matrice de l’API en lecture seule : 12 fonctions × 3 rôles', async () => {
      await start(false);
      await openRoles();
      const panel = page.querySelector('#panel-roles')!;
      expect(panel.textContent).toContain('Rôles fixes en V1');
      const lines = panel.querySelectorAll('[data-permission]');
      expect(lines).toHaveLength(12);
      expect(lines[1].textContent).toContain('Accroche et constat');
      expect(panel.querySelector('button, input')).toBeNull();
      await verifyAccessibility(page);
    });
  });

  describe('Maquette (lots validés)', () => {
    it('rend la matrice en cartes sur mobile, chaque marque nommée par son rôle', async () => {
      await start(false);
      await openRoles();
      expect(page.querySelector('#panel-roles table')).toBeNull();
      const lines = page.querySelectorAll('li[data-permission]');
      expect(lines).toHaveLength(12);
      const marks = [...lines[0].querySelectorAll('[role="img"]')].map((m) =>
        m.getAttribute('aria-label'),
      );
      expect(marks).toEqual(['Admin : autorisé', 'Éditeur : autorisé', 'Trésorier : non autorisé']);
      await verifyAccessibility(page);
    });
  });
});
