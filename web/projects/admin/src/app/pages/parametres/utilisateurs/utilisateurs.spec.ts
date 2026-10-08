import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Utilisateur } from './utilisateurs.models';
import { verifierAccessibilite } from '../../../testing/axe';
import { Utilisateurs } from './utilisateurs';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function attendre(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const il = (heures: number) => new Date(Date.now() - heures * 3_600_000).toISOString();

const salou: Utilisateur = {
  id: 'u1', nom: 'Salou Camara', initiales: 'SC', email: 'salou@exemple.test', role: 'ADMIN',
  statut: 'ACTIF', methodeConnexion: 'LIEN', derniereActivite: il(0.01),
};
const dialla: Utilisateur = {
  id: 'u2', nom: 'Dialla Camara', initiales: 'DC', email: 'dialla@exemple.test', role: 'EDITEUR',
  statut: 'ACTIF', methodeConnexion: 'MOT_DE_PASSE', derniereActivite: il(2),
};
const fatoumata: Utilisateur = {
  id: 'u3', nom: 'Fatoumata N’Diaye', initiales: 'FN', email: 'fatoumata@exemple.test', role: 'EDITEUR',
  statut: 'INVITE', methodeConnexion: 'LIEN', derniereActivite: null,
};
const desactive: Utilisateur = {
  id: 'u4', nom: 'Ancien Membre', initiales: 'AM', email: 'ancien@exemple.test', role: 'EDITEUR',
  statut: 'DESACTIVE', methodeConnexion: 'LIEN', derniereActivite: il(100),
};

describe('Utilisateurs', () => {
  let fixture: ComponentFixture<Utilisateurs>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Utilisateurs],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Utilisateurs);
    page = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  async function afficher(liste: Utilisateur[] = [salou, dialla, fatoumata]) {
    http.expectOne('/api/admin/utilisateurs').flush(liste);
    await attendre(fixture);
  }

  function ligne(nom: string): HTMLElement {
    return [...page.querySelectorAll<HTMLElement>('li')].find((li) => li.textContent!.includes(nom))!;
  }

  async function ouvrir(nom: string) {
    ligne(nom).querySelector<HTMLButtonElement>('button')!.click();
    await attendre(fixture);
  }

  function bouton(texte: string): HTMLButtonElement {
    return [...page.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes(texte))!;
  }

  it('affiche la liste comme la maquette : nom, méthode et activité, rôle, nombre de comptes', async () => {
    await afficher();

    expect(page.querySelector('h1')!.textContent).toContain('Utilisateurs');
    expect(page.querySelector('h1')!.textContent).toContain('3 comptes');
    expect(ligne('Salou Camara').textContent).toContain('SC');
    expect(ligne('Salou Camara').textContent).toContain('Lien par e-mail · à l’instant');
    expect(ligne('Salou Camara').textContent).toContain('Admin');
    expect(ligne('Dialla Camara').textContent).toContain('Mot de passe · il y a 2 h');
    expect(ligne('Dialla Camara').textContent).toContain('Éditeur');
    expect(ligne('Fatoumata').textContent).toContain('Invitation envoyée');
  });

  it('un compte désactivé est signalé', async () => {
    await afficher([salou, desactive]);
    expect(ligne('Ancien Membre').textContent).toContain('Compte désactivé');
  });

  it('accessibilité : chaque ligne est un bouton d\'au moins 44 px et annonce son état', async () => {
    await afficher();
    const bouton = ligne('Dialla Camara').querySelector('button')!;
    expect(bouton.className).toMatch(/min-h-16/);
    expect(bouton.getAttribute('aria-expanded')).toBe('false');
    await ouvrir('Dialla Camara');
    expect(ligne('Dialla Camara').querySelector('button')!.getAttribute('aria-expanded')).toBe('true');
    expect(ligne('Dialla Camara').textContent).toContain('dialla@exemple.test');
  });

  it('invite un membre : champs libellés, envoi, puis rechargement de la liste', async () => {
    await afficher();
    bouton('+ Inviter un membre').click();
    await attendre(fixture);

    for (const [id, libelle] of [['invite-nom', 'Nom'], ['invite-email', 'Adresse e-mail'], ['invite-role', 'Rôle']]) {
      expect(page.querySelector(`label[for=${id}]`)!.textContent).toContain(libelle);
    }
    const nom = page.querySelector<HTMLInputElement>('#invite-nom')!;
    nom.value = 'Oumar Sow';
    nom.dispatchEvent(new Event('input'));
    const email = page.querySelector<HTMLInputElement>('#invite-email')!;
    email.value = 'oumar@exemple.test';
    email.dispatchEvent(new Event('input'));
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await attendre(fixture);

    const requete = http.expectOne('/api/admin/utilisateurs');
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body).toEqual({ nom: 'Oumar Sow', email: 'oumar@exemple.test', role: 'EDITEUR' });
    requete.flush({ ...fatoumata, id: 'u5', nom: 'Oumar Sow' }, { status: 201, statusText: 'Created' });
    await attendre(fixture);
    http.expectOne('/api/admin/utilisateurs').flush([salou, dialla, fatoumata]);
    await attendre(fixture);

    expect(page.querySelector('[role=status]')!.textContent).toContain('Invitation envoyée.');
    expect(page.querySelector('form')).toBeNull();
  });

  it('refuse une invitation sans nom ni adresse, sans appeler l\'API', async () => {
    await afficher();
    bouton('+ Inviter un membre').click();
    await attendre(fixture);
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await attendre(fixture);

    http.expectNone('/api/admin/utilisateurs');
    // Chaque erreur est rattachée à son champ, et le focus va au premier champ en erreur.
    expect(page.querySelector('#invite-nom-erreur')!.textContent).toContain('Saisissez le nom du membre.');
    expect(page.querySelector('#invite-email-erreur')!.textContent).toContain('Saisissez l’adresse e-mail');
    expect(page.querySelector('#invite-nom')!.getAttribute('aria-invalid')).toBe('true');
    expect(page.querySelector('#invite-nom')!.getAttribute('aria-describedby')).toBe('invite-nom-erreur');
    expect(page.querySelector('#invite-email')!.getAttribute('aria-describedby')).toBe('invite-email-erreur');
    expect(document.activeElement!.id).toBe('invite-nom');
  });

  it('désactive un compte après confirmation', async () => {
    await afficher();
    await ouvrir('Dialla Camara');
    bouton('Désactiver le compte').click();
    await attendre(fixture);

    const dialogue = page.querySelector('[role=alertdialog]')!;
    expect(dialogue.textContent).toContain('Désactiver Dialla Camara ?');
    expect(dialogue.textContent).toContain('Ses sessions ouvertes seront fermées immédiatement.');
    http.expectNone((r) => r.method === 'PATCH');

    [...dialogue.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Désactiver')!.click();
    await attendre(fixture);
    const requete = http.expectOne('/api/admin/utilisateurs/u2');
    expect(requete.request.method).toBe('PATCH');
    expect(requete.request.body).toEqual({ statut: 'DESACTIVE' });
    requete.flush({ ...dialla, statut: 'DESACTIVE' });
    await attendre(fixture);
    http.expectOne('/api/admin/utilisateurs').flush([salou, { ...dialla, statut: 'DESACTIVE' }, fatoumata]);
    await attendre(fixture);

    expect(page.querySelector('[role=status]')!.textContent).toContain('sessions sont fermées');
    expect(ligne('Dialla Camara').textContent).toContain('Compte désactivé');
  });

  it('annuler la confirmation n\'appelle pas l\'API', async () => {
    await afficher();
    await ouvrir('Dialla Camara');
    bouton('Désactiver le compte').click();
    await attendre(fixture);
    bouton('Annuler').click();
    await attendre(fixture);

    http.expectNone((r) => r.method === 'PATCH');
    expect(page.querySelector('[role=alertdialog]')).toBeNull();
  });

  it('affiche « dernier administrateur » quand l\'API refuse', async () => {
    await afficher([salou, dialla]);
    await ouvrir('Salou Camara');
    bouton('Désactiver le compte').click();
    await attendre(fixture);
    [...page.querySelectorAll('[role=alertdialog] button')].find((b) => b.textContent!.trim() === 'Désactiver')!
      .dispatchEvent(new Event('click'));
    await attendre(fixture);

    http.expectOne('/api/admin/utilisateurs/u1').flush(
      { detail: 'Il doit rester au moins un administrateur actif.' },
      { status: 409, statusText: 'Conflict' },
    );
    await attendre(fixture);

    expect(page.querySelector('[role=alert]')!.textContent).toContain('au moins un administrateur actif');
  });

  it('change le rôle', async () => {
    await afficher();
    await ouvrir('Dialla Camara');
    expect(bouton('Passer en administrateur')).toBeTruthy();
    bouton('Passer en administrateur').click();
    await attendre(fixture);

    const requete = http.expectOne('/api/admin/utilisateurs/u2');
    expect(requete.request.body).toEqual({ role: 'ADMIN' });
    requete.flush({ ...dialla, role: 'ADMIN' });
    await attendre(fixture);
    http.expectOne('/api/admin/utilisateurs').flush([salou, { ...dialla, role: 'ADMIN' }, fatoumata]);
    await attendre(fixture);
  });

  it('renvoie l\'invitation d\'un compte invité', async () => {
    await afficher();
    await ouvrir('Fatoumata');
    bouton('Renvoyer l’invitation').click();
    await attendre(fixture);

    const requete = http.expectOne('/api/admin/utilisateurs/u3/invitation');
    expect(requete.request.method).toBe('POST');
    requete.flush(null, { status: 204, statusText: 'No Content' });
    await attendre(fixture);
    http.expectOne('/api/admin/utilisateurs').flush([salou, dialla, fatoumata]);
    await attendre(fixture);

    expect(page.querySelector('[role=status]')!.textContent).toContain('l’ancien lien ne fonctionne plus');
  });

  it('réactive un compte désactivé', async () => {
    await afficher([salou, desactive]);
    await ouvrir('Ancien Membre');
    expect(page.textContent).not.toContain('Renvoyer l’invitation');
    bouton('Réactiver le compte').click();
    await attendre(fixture);

    const requete = http.expectOne('/api/admin/utilisateurs/u4');
    expect(requete.request.body).toEqual({ statut: 'ACTIF' });
    requete.flush({ ...desactive, statut: 'ACTIF' });
    await attendre(fixture);
    http.expectOne('/api/admin/utilisateurs').flush([salou, { ...desactive, statut: 'ACTIF' }]);
    await attendre(fixture);
  });

  it('un 403 de l\'API affiche « Accès réservé aux administrateurs »', async () => {
    http.expectOne('/api/admin/utilisateurs').flush(null, { status: 403, statusText: 'Forbidden' });
    await attendre(fixture);
    expect(page.querySelector('[role=alert]')!.textContent).toContain('Accès réservé aux administrateurs');
  });

  describe('accessibilité (axe-core)', () => {
    it('la liste n\'a aucune violation', async () => {
      await afficher([salou, dialla, fatoumata, desactive]);
      await verifierAccessibilite(page);
    });

    it('une ligne ouverte, le formulaire d\'invitation et la confirmation n\'ont aucune violation', async () => {
      await afficher();
      await ouvrir('Dialla Camara');
      await verifierAccessibilite(page);
      bouton('Désactiver le compte').click();
      await attendre(fixture);
      expect(page.querySelector('[role=alertdialog]')).not.toBeNull();
      await verifierAccessibilite(page);
      bouton('Annuler').click();
      bouton('+ Inviter un membre').click();
      await attendre(fixture);
      expect(page.querySelector('form')).not.toBeNull();
      await verifierAccessibilite(page);
    });
  });

  describe('focus et annonces', () => {
    it('les régions d\'annonce existent avant tout message (contenu variable, région persistante)', async () => {
      await afficher();
      expect(page.querySelector('[role=status]')).not.toBeNull();
      expect(page.querySelector('[role=alert]')).not.toBeNull();
    });

    it('ouvrir la confirmation place le focus sur « Annuler » (choix le plus sûr)', async () => {
      await afficher();
      await ouvrir('Dialla Camara');
      bouton('Désactiver le compte').click();
      await attendre(fixture);

      expect(document.activeElement!.id).toBe('annuler-desactivation');
      const dialogue = page.querySelector('[role=alertdialog]')!;
      expect(dialogue.getAttribute('aria-labelledby')).toBe('confirmation-titre-u2');
      expect(dialogue.getAttribute('aria-describedby')).toBe('confirmation-texte-u2');
      expect(page.querySelector('#confirmation-titre-u2')!.textContent).toContain('Désactiver Dialla Camara ?');
    });

    it('Échap ferme la confirmation et rend le focus au bouton « Désactiver le compte »', async () => {
      await afficher();
      await ouvrir('Dialla Camara');
      bouton('Désactiver le compte').click();
      await attendre(fixture);

      page.querySelector('[role=alertdialog]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await attendre(fixture);

      expect(page.querySelector('[role=alertdialog]')).toBeNull();
      expect(document.activeElement!.id).toBe('desactiver-u2');
    });

    it('« Annuler » rend aussi le focus au bouton d\'origine', async () => {
      await afficher();
      await ouvrir('Dialla Camara');
      bouton('Désactiver le compte').click();
      await attendre(fixture);
      bouton('Annuler').click();
      await attendre(fixture);
      expect(document.activeElement!.id).toBe('desactiver-u2');
    });

    it('après la désactivation, le focus revient à la ligne du compte', async () => {
      await afficher();
      await ouvrir('Dialla Camara');
      bouton('Désactiver le compte').click();
      await attendre(fixture);
      [...page.querySelectorAll('[role=alertdialog] button')]
        .find((b) => b.textContent!.trim() === 'Désactiver')!
        .dispatchEvent(new Event('click'));
      await attendre(fixture);
      http.expectOne('/api/admin/utilisateurs/u2').flush({ ...dialla, statut: 'DESACTIVE' });
      await attendre(fixture);
      http.expectOne('/api/admin/utilisateurs').flush([salou, { ...dialla, statut: 'DESACTIVE' }, fatoumata]);
      await attendre(fixture);

      expect(document.activeElement!.id).toBe('ligne-u2');
    });

    it('ouvrir le formulaire d\'invitation place le focus sur le nom ; le bouton annonce ce qu\'il commande', async () => {
      await afficher();
      const inviter = page.querySelector<HTMLButtonElement>('#bouton-inviter')!;
      expect(inviter.getAttribute('aria-controls')).toBeNull(); // rien à commander tant que le formulaire n'existe pas
      inviter.click();
      await attendre(fixture);

      expect(document.activeElement!.id).toBe('invite-nom');
      expect(inviter.getAttribute('aria-expanded')).toBe('true');
      expect(inviter.getAttribute('aria-controls')).toBe('formulaire-invitation');
      expect(page.querySelector('#formulaire-invitation')).not.toBeNull();
    });

    it('fermer le formulaire rend le focus au bouton « + Inviter un membre »', async () => {
      await afficher();
      bouton('+ Inviter un membre').click();
      await attendre(fixture);
      page.querySelector<HTMLButtonElement>('#bouton-inviter')!.click();
      await attendre(fixture);
      expect(document.activeElement!.id).toBe('bouton-inviter');
    });

    it('après une invitation réussie, le focus revient au bouton d\'invitation', async () => {
      await afficher();
      bouton('+ Inviter un membre').click();
      await attendre(fixture);
      const nom = page.querySelector<HTMLInputElement>('#invite-nom')!;
      nom.value = 'Oumar Sow';
      nom.dispatchEvent(new Event('input'));
      const email = page.querySelector<HTMLInputElement>('#invite-email')!;
      email.value = 'oumar@exemple.test';
      email.dispatchEvent(new Event('input'));
      page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await attendre(fixture);
      http.expectOne('/api/admin/utilisateurs').flush({ ...fatoumata, id: 'u5' }, { status: 201, statusText: 'Created' });
      await attendre(fixture);
      http.expectOne('/api/admin/utilisateurs').flush([salou, dialla, fatoumata]);
      await attendre(fixture);

      expect(document.activeElement!.id).toBe('bouton-inviter');
    });

    it('une ligne repliée ne référence pas un panneau absent (`aria-controls`)', async () => {
      await afficher();
      const ligneDialla = page.querySelector<HTMLButtonElement>('#ligne-u2')!;
      expect(ligneDialla.getAttribute('aria-controls')).toBeNull();
      ligneDialla.click();
      await attendre(fixture);
      expect(ligneDialla.getAttribute('aria-controls')).toBe('actions-u2');
      expect(page.querySelector('#actions-u2')).not.toBeNull();
    });
  });
});

