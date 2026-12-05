import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { User } from './users.models';
import { verifyAccessibility } from '../../../testing/axe';
import { Users } from './users';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const il = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

const salou: User = {
  id: 'u1',
  name: 'Salou Camara',
  initials: 'SC',
  email: 'salou@exemple.test',
  role: 'ADMIN',
  status: 'ACTIVE',
  loginMethod: 'LINK',
  lastActivity: il(0.01),
};
const dialla: User = {
  id: 'u2',
  name: 'Dialla Camara',
  initials: 'DC',
  email: 'dialla@exemple.test',
  role: 'EDITOR',
  status: 'ACTIVE',
  loginMethod: 'PASSWORD',
  lastActivity: il(2),
};
const fatoumata: User = {
  id: 'u3',
  name: 'Fatoumata N’Diaye',
  initials: 'FN',
  email: 'fatoumata@exemple.test',
  role: 'EDITOR',
  status: 'INVITED',
  loginMethod: 'LINK',
  lastActivity: null,
};
const disabled: User = {
  id: 'u4',
  name: 'Ancien Membre',
  initials: 'AM',
  email: 'ancien@exemple.test',
  role: 'EDITOR',
  status: 'DISABLED',
  loginMethod: 'LINK',
  lastActivity: il(100),
};

describe('Utilisateurs', () => {
  let fixture: ComponentFixture<Users>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Users],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Users);
    page = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  async function display(list: User[] = [salou, dialla, fatoumata]) {
    http.expectOne('/api/admin/users').flush(list);
    await wait(fixture);
  }

  function line(name: string): HTMLElement {
    return [...page.querySelectorAll<HTMLElement>('li')].find((li) =>
      li.textContent!.includes(name),
    )!;
  }

  async function open(name: string) {
    line(name).querySelector<HTMLButtonElement>('button')!.click();
    await wait(fixture);
  }

  function button(text: string): HTMLButtonElement {
    return [...page.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.includes(text),
    )!;
  }

  it('affiche la liste comme la maquette : nom, méthode et activité, rôle, nombre de comptes', async () => {
    await display();

    expect(page.querySelector('h1')!.textContent).toContain('Utilisateurs');
    expect(page.querySelector('h1')!.textContent).toContain('3 comptes');
    expect(line('Salou Camara').textContent).toContain('SC');
    expect(line('Salou Camara').textContent).toContain('Lien par e-mail · à l’instant');
    expect(line('Salou Camara').textContent).toContain('Admin');
    expect(line('Dialla Camara').textContent).toContain('Mot de passe · il y a 2 h');
    expect(line('Dialla Camara').textContent).toContain('Éditeur');
    expect(line('Fatoumata').textContent).toContain('Invitation envoyée');
  });

  it('un compte désactivé est signalé', async () => {
    await display([salou, disabled]);
    expect(line('Ancien Membre').textContent).toContain('Compte désactivé');
  });

  it("accessibilité : chaque ligne est un bouton d'au moins 44 px et annonce son état", async () => {
    await display();
    const button = line('Dialla Camara').querySelector('button')!;
    expect(button.className).toMatch(/min-h-16/);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    await open('Dialla Camara');
    expect(line('Dialla Camara').querySelector('button')!.getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(line('Dialla Camara').textContent).toContain('dialla@exemple.test');
  });

  it('invite un membre : champs libellés, envoi, puis rechargement de la liste', async () => {
    await display();
    button('+ Inviter un membre').click();
    await wait(fixture);

    for (const [id, label] of [
      ['invited-name', 'Nom'],
      ['invited-email', 'Adresse e-mail'],
      ['invited-role', 'Rôle'],
    ]) {
      expect(page.querySelector(`label[for=${id}]`)!.textContent).toContain(label);
    }
    const name = page.querySelector<HTMLInputElement>('#invited-name')!;
    name.value = 'Oumar Sow';
    name.dispatchEvent(new Event('input'));
    const email = page.querySelector<HTMLInputElement>('#invited-email')!;
    email.value = 'oumar@exemple.test';
    email.dispatchEvent(new Event('input'));
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/users');
    expect(httpRequest.request.method).toBe('POST');
    expect(httpRequest.request.body).toEqual({
      name: 'Oumar Sow',
      email: 'oumar@exemple.test',
      role: 'EDITOR',
    });
    httpRequest.flush(
      { ...fatoumata, id: 'u5', name: 'Oumar Sow' },
      { status: 201, statusText: 'Created' },
    );
    await wait(fixture);
    http.expectOne('/api/admin/users').flush([salou, dialla, fatoumata]);
    await wait(fixture);

    expect(page.querySelector('[role=status]')!.textContent).toContain('Invitation envoyée.');
    expect(page.querySelector('form')).toBeNull();
  });

  it("refuse une invitation sans nom ni adresse, sans appeler l'API", async () => {
    await display();
    button('+ Inviter un membre').click();
    await wait(fixture);
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await wait(fixture);

    http.expectNone('/api/admin/users');
    // Chaque erreur est rattachée à son champ, et le focus va au premier champ en erreur.
    expect(page.querySelector('#invited-name-error')!.textContent).toContain(
      'Saisissez le nom du membre.',
    );
    expect(page.querySelector('#invited-email-error')!.textContent).toContain(
      'Saisissez l’adresse e-mail',
    );
    expect(page.querySelector('#invited-name')!.getAttribute('aria-invalid')).toBe('true');
    expect(page.querySelector('#invited-name')!.getAttribute('aria-describedby')).toBe(
      'invited-name-error',
    );
    expect(page.querySelector('#invited-email')!.getAttribute('aria-describedby')).toBe(
      'invited-email-error',
    );
    expect(document.activeElement!.id).toBe('invited-name');
  });

  it('désactive un compte après confirmation', async () => {
    await display();
    await open('Dialla Camara');
    button('Désactiver le compte').click();
    await wait(fixture);

    const dialog = page.querySelector('[role=alertdialog]')!;
    expect(dialog.textContent).toContain('Désactiver Dialla Camara ?');
    expect(dialog.textContent).toContain('Ses sessions ouvertes seront fermées immédiatement.');
    http.expectNone((r) => r.method === 'PATCH');

    [...dialog.querySelectorAll('button')]
      .find((b) => b.textContent!.trim() === 'Désactiver')!
      .click();
    await wait(fixture);
    const httpRequest = http.expectOne('/api/admin/users/u2');
    expect(httpRequest.request.method).toBe('PATCH');
    expect(httpRequest.request.body).toEqual({ status: 'DISABLED' });
    httpRequest.flush({ ...dialla, status: 'DISABLED' });
    await wait(fixture);
    http.expectOne('/api/admin/users').flush([salou, { ...dialla, status: 'DISABLED' }, fatoumata]);
    await wait(fixture);

    expect(page.querySelector('[role=status]')!.textContent).toContain('sessions sont fermées');
    expect(line('Dialla Camara').textContent).toContain('Compte désactivé');
  });

  it("annuler la confirmation n'appelle pas l'API", async () => {
    await display();
    await open('Dialla Camara');
    button('Désactiver le compte').click();
    await wait(fixture);
    button('Annuler').click();
    await wait(fixture);

    http.expectNone((r) => r.method === 'PATCH');
    expect(page.querySelector('[role=alertdialog]')).toBeNull();
  });

  it("affiche « dernier administrateur » quand l'API refuse", async () => {
    await display([salou, dialla]);
    await open('Salou Camara');
    button('Désactiver le compte').click();
    await wait(fixture);
    [...page.querySelectorAll('[role=alertdialog] button')]
      .find((b) => b.textContent!.trim() === 'Désactiver')!
      .dispatchEvent(new Event('click'));
    await wait(fixture);

    http
      .expectOne('/api/admin/users/u1')
      .flush(
        { detail: 'Il doit rester au moins un administrateur actif.' },
        { status: 409, statusText: 'Conflict' },
      );
    await wait(fixture);

    expect(page.querySelector('[role=alert]')!.textContent).toContain(
      'au moins un administrateur actif',
    );
  });

  it('change le rôle', async () => {
    await display();
    await open('Dialla Camara');
    expect(button('Passer en administrateur')).toBeTruthy();
    button('Passer en administrateur').click();
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/users/u2');
    expect(httpRequest.request.body).toEqual({ role: 'ADMIN' });
    httpRequest.flush({ ...dialla, role: 'ADMIN' });
    await wait(fixture);
    http.expectOne('/api/admin/users').flush([salou, { ...dialla, role: 'ADMIN' }, fatoumata]);
    await wait(fixture);
  });

  it('fait passer un éditeur en trésorier (SPEC 013)', async () => {
    await display();
    await open('Dialla Camara');
    button('Passer en trésorier').click();
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/users/u2');
    expect(httpRequest.request.body).toEqual({ role: 'TREASURER' });
    httpRequest.flush({ ...dialla, role: 'TREASURER' });
    await wait(fixture);
    http.expectOne('/api/admin/users').flush([salou, { ...dialla, role: 'TREASURER' }, fatoumata]);
    await wait(fixture);
    expect(page.textContent).toContain('Trésorier');
  });

  it("renvoie l'invitation d'un compte invité", async () => {
    await display();
    await open('Fatoumata');
    button('Renvoyer l’invitation').click();
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/users/u3/invitation');
    expect(httpRequest.request.method).toBe('POST');
    httpRequest.flush(null, { status: 204, statusText: 'No Content' });
    await wait(fixture);
    http.expectOne('/api/admin/users').flush([salou, dialla, fatoumata]);
    await wait(fixture);

    expect(page.querySelector('[role=status]')!.textContent).toContain(
      'l’ancien lien ne fonctionne plus',
    );
  });

  it('réactive un compte désactivé', async () => {
    await display([salou, disabled]);
    await open('Ancien Membre');
    expect(page.textContent).not.toContain('Renvoyer l’invitation');
    button('Réactiver le compte').click();
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/users/u4');
    expect(httpRequest.request.body).toEqual({ status: 'ACTIVE' });
    httpRequest.flush({ ...disabled, status: 'ACTIVE' });
    await wait(fixture);
    http.expectOne('/api/admin/users').flush([salou, { ...disabled, status: 'ACTIVE' }]);
    await wait(fixture);
  });

  it("un 403 de l'API affiche « Accès réservé aux administrateurs »", async () => {
    http.expectOne('/api/admin/users').flush(null, { status: 403, statusText: 'Forbidden' });
    await wait(fixture);
    expect(page.querySelector('[role=alert]')!.textContent).toContain(
      'Accès réservé aux administrateurs',
    );
  });

  describe('accessibilité (axe-core)', () => {
    it("la liste n'a aucune violation", async () => {
      await display([salou, dialla, fatoumata, disabled]);
      await verifyAccessibility(page);
    });

    it("une ligne ouverte, le formulaire d'invitation et la confirmation n'ont aucune violation", async () => {
      await display();
      await open('Dialla Camara');
      await verifyAccessibility(page);
      button('Désactiver le compte').click();
      await wait(fixture);
      expect(page.querySelector('[role=alertdialog]')).not.toBeNull();
      await verifyAccessibility(page);
      button('Annuler').click();
      button('+ Inviter un membre').click();
      await wait(fixture);
      expect(page.querySelector('form')).not.toBeNull();
      await verifyAccessibility(page);
    });
  });

  describe('focus et annonces', () => {
    it("les régions d'annonce existent avant tout message (contenu variable, région persistante)", async () => {
      await display();
      expect(page.querySelector('[role=status]')).not.toBeNull();
      expect(page.querySelector('[role=alert]')).not.toBeNull();
    });

    it('ouvrir la confirmation place le focus sur « Annuler » (choix le plus sûr)', async () => {
      await display();
      await open('Dialla Camara');
      button('Désactiver le compte').click();
      await wait(fixture);

      expect(document.activeElement!.id).toBe('cancel-deactivation');
      const dialog = page.querySelector('[role=alertdialog]')!;
      expect(dialog.getAttribute('aria-labelledby')).toBe('confirmation-title-u2');
      expect(dialog.getAttribute('aria-describedby')).toBe('confirmation-text-u2');
      expect(page.querySelector('#confirmation-title-u2')!.textContent).toContain(
        'Désactiver Dialla Camara ?',
      );
    });

    it('Échap ferme la confirmation et rend le focus au bouton « Désactiver le compte »', async () => {
      await display();
      await open('Dialla Camara');
      button('Désactiver le compte').click();
      await wait(fixture);

      page
        .querySelector('[role=alertdialog]')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await wait(fixture);

      expect(page.querySelector('[role=alertdialog]')).toBeNull();
      expect(document.activeElement!.id).toBe('disable-u2');
    });

    it("« Annuler » rend aussi le focus au bouton d'origine", async () => {
      await display();
      await open('Dialla Camara');
      button('Désactiver le compte').click();
      await wait(fixture);
      button('Annuler').click();
      await wait(fixture);
      expect(document.activeElement!.id).toBe('disable-u2');
    });

    it('après la désactivation, le focus revient à la ligne du compte', async () => {
      await display();
      await open('Dialla Camara');
      button('Désactiver le compte').click();
      await wait(fixture);
      [...page.querySelectorAll('[role=alertdialog] button')]
        .find((b) => b.textContent!.trim() === 'Désactiver')!
        .dispatchEvent(new Event('click'));
      await wait(fixture);
      http.expectOne('/api/admin/users/u2').flush({ ...dialla, status: 'DISABLED' });
      await wait(fixture);
      http
        .expectOne('/api/admin/users')
        .flush([salou, { ...dialla, status: 'DISABLED' }, fatoumata]);
      await wait(fixture);

      expect(document.activeElement!.id).toBe('line-u2');
    });

    it("ouvrir le formulaire d'invitation place le focus sur le nom ; le bouton annonce ce qu'il commande", async () => {
      await display();
      const invite = page.querySelector<HTMLButtonElement>('#button-invite')!;
      expect(invite.getAttribute('aria-controls')).toBeNull(); // rien à commander tant que le formulaire n'existe pas
      invite.click();
      await wait(fixture);

      expect(document.activeElement!.id).toBe('invited-name');
      expect(invite.getAttribute('aria-expanded')).toBe('true');
      expect(invite.getAttribute('aria-controls')).toBe('form-invitation');
      expect(page.querySelector('#form-invitation')).not.toBeNull();
    });

    it('fermer le formulaire rend le focus au bouton « + Inviter un membre »', async () => {
      await display();
      button('+ Inviter un membre').click();
      await wait(fixture);
      page.querySelector<HTMLButtonElement>('#button-invite')!.click();
      await wait(fixture);
      expect(document.activeElement!.id).toBe('button-invite');
    });

    it("après une invitation réussie, le focus revient au bouton d'invitation", async () => {
      await display();
      button('+ Inviter un membre').click();
      await wait(fixture);
      const name = page.querySelector<HTMLInputElement>('#invited-name')!;
      name.value = 'Oumar Sow';
      name.dispatchEvent(new Event('input'));
      const email = page.querySelector<HTMLInputElement>('#invited-email')!;
      email.value = 'oumar@exemple.test';
      email.dispatchEvent(new Event('input'));
      page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await wait(fixture);
      http
        .expectOne('/api/admin/users')
        .flush({ ...fatoumata, id: 'u5' }, { status: 201, statusText: 'Created' });
      await wait(fixture);
      http.expectOne('/api/admin/users').flush([salou, dialla, fatoumata]);
      await wait(fixture);

      expect(document.activeElement!.id).toBe('button-invite');
    });

    it('une ligne repliée ne référence pas un panneau absent (`aria-controls`)', async () => {
      await display();
      const lineDialla = page.querySelector<HTMLButtonElement>('#line-u2')!;
      expect(lineDialla.getAttribute('aria-controls')).toBeNull();
      lineDialla.click();
      await wait(fixture);
      expect(lineDialla.getAttribute('aria-controls')).toBe('actions-u2');
      expect(page.querySelector('#actions-u2')).not.toBeNull();
    });
  });
});
