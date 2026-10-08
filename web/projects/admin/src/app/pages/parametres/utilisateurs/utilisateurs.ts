import { Component, Injector, OnInit, afterNextRender, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Role } from '../../../auth/auth.models';
import { messageErreur } from '../../../auth/erreurs';
import { depuis } from './activite';
import { Utilisateur } from './utilisateurs.models';
import { UtilisateursService } from './utilisateurs.service';

/** Paramètres · Utilisateurs (maquette BO mobile · Paramètres, section « Utilisateurs ») — administrateur. */
@Component({
  selector: 'bo-utilisateurs',
  imports: [RouterLink],
  templateUrl: './utilisateurs.html',
})
export class Utilisateurs implements OnInit {
  private readonly service = inject(UtilisateursService);
  private readonly injector = inject(Injector);

  readonly utilisateurs = signal<Utilisateur[]>([]);
  readonly chargement = signal(true);
  readonly erreur = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly enCours = signal(false);

  readonly formulaireOuvert = signal(false);
  readonly nom = signal('');
  readonly email = signal('');
  readonly role = signal<Role>('EDITEUR');
  /** Erreurs du formulaire d'invitation, rattachées à leur champ. */
  readonly erreurNom = signal<string | null>(null);
  readonly erreurEmail = signal<string | null>(null);

  /** Ligne dont les actions sont affichées. */
  readonly ouvert = signal<string | null>(null);
  /** Compte dont la désactivation attend une confirmation. */
  readonly aConfirmer = signal<Utilisateur | null>(null);

  readonly nombre = computed(() => {
    const n = this.utilisateurs().length;
    return n === 1 ? '1 compte' : `${n} comptes`;
  });

  async ngOnInit(): Promise<void> {
    await this.charger();
  }

  async charger(): Promise<void> {
    try {
      this.utilisateurs.set(await this.service.lister());
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.chargement.set(false);
    }
  }

  libelleRole(role: Role): string {
    return role === 'ADMIN' ? 'Admin' : 'Éditeur';
  }

  /** « Lien par e-mail · aujourd'hui », « Invitation envoyée »… (maquette). */
  meta(u: Utilisateur): string {
    if (u.statut === 'INVITE') {
      return 'Invitation envoyée';
    }
    if (u.statut === 'DESACTIVE') {
      return 'Compte désactivé';
    }
    const methode = u.methodeConnexion === 'MOT_DE_PASSE' ? 'Mot de passe' : 'Lien par e-mail';
    return `${methode} · ${depuis(u.derniereActivite)}`;
  }

  classeAvatar(u: Utilisateur): string {
    if (u.statut === 'DESACTIVE') {
      return 'bg-bord text-gris';
    }
    if (u.statut === 'INVITE') {
      return 'bg-ok-fond text-ok';
    }
    return u.role === 'ADMIN' ? 'bg-or text-nuit' : 'bg-bleu/10 text-bleu';
  }

  saisirNom(evenement: Event): void {
    this.nom.set((evenement.target as HTMLInputElement).value);
  }

  saisirEmail(evenement: Event): void {
    this.email.set((evenement.target as HTMLInputElement).value);
  }

  choisirRole(evenement: Event): void {
    this.role.set((evenement.target as HTMLSelectElement).value as Role);
  }

  /** Ouvre le formulaire (focus sur le premier champ) ou le ferme (focus rendu au bouton). */
  basculerFormulaire(): void {
    const ouvre = !this.formulaireOuvert();
    this.formulaireOuvert.set(ouvre);
    this.erreur.set(null);
    this.effacerErreursFormulaire();
    this.focaliser(ouvre ? 'invite-nom' : 'bouton-inviter');
  }

  basculerLigne(id: string): void {
    this.ouvert.update((courant) => (courant === id ? null : id));
    this.aConfirmer.set(null);
    this.erreur.set(null);
  }

  async inviter(evenement: Event): Promise<void> {
    evenement.preventDefault();
    if (this.enCours()) {
      return;
    }
    this.effacerErreursFormulaire();
    if (!this.nom().trim()) {
      this.erreurNom.set('Saisissez le nom du membre.');
    }
    if (!this.email().trim()) {
      this.erreurEmail.set('Saisissez l’adresse e-mail du membre.');
    }
    if (this.erreurNom() || this.erreurEmail()) {
      this.focaliser(this.erreurNom() ? 'invite-nom' : 'invite-email'); // premier champ en erreur
      return;
    }
    await this.executer(async () => {
      await this.service.inviter({
        nom: this.nom().trim(),
        email: this.email().trim(),
        role: this.role(),
      });
      this.message.set('Invitation envoyée.');
      this.nom.set('');
      this.email.set('');
      this.role.set('EDITEUR');
      this.formulaireOuvert.set(false);
      this.focaliser('bouton-inviter');
    });
  }

  async changerRole(u: Utilisateur): Promise<void> {
    const cible: Role = u.role === 'ADMIN' ? 'EDITEUR' : 'ADMIN';
    await this.executer(async () => {
      await this.service.changerRole(u.id, cible);
      this.message.set(`${u.nom} est maintenant ${cible === 'ADMIN' ? 'administrateur' : 'éditeur'}.`);
    });
  }

  /** Ouvre la confirmation : le focus va sur « Annuler », le choix le plus sûr pour une action destructive. */
  demanderDesactivation(u: Utilisateur): void {
    this.aConfirmer.set(u);
    this.erreur.set(null);
    this.focaliser('annuler-desactivation');
  }

  /** Annule : le focus revient au bouton qui avait ouvert la confirmation. */
  annuler(): void {
    const u = this.aConfirmer();
    this.aConfirmer.set(null);
    if (u) {
      this.focaliser('desactiver-' + u.id);
    }
  }

  async confirmerDesactivation(): Promise<void> {
    const u = this.aConfirmer();
    if (!u) {
      return;
    }
    await this.executer(async () => {
      await this.service.desactiver(u.id);
      this.message.set(`${u.nom} est désactivé : ses sessions sont fermées.`);
    });
    this.aConfirmer.set(null);
    this.focaliser('ligne-' + u.id); // le bouton « Désactiver » a disparu avec le changement de statut
  }

  async reactiver(u: Utilisateur): Promise<void> {
    await this.executer(async () => {
      await this.service.reactiver(u.id);
      this.message.set(`${u.nom} est réactivé.`);
    });
  }

  async renvoyer(u: Utilisateur): Promise<void> {
    await this.executer(async () => {
      await this.service.renvoyerInvitation(u.id);
      this.message.set('Invitation renvoyée : l’ancien lien ne fonctionne plus.');
    });
  }

  private effacerErreursFormulaire(): void {
    this.erreurNom.set(null);
    this.erreurEmail.set(null);
  }

  /** Place le focus une fois la vue mise à jour (l'élément visé peut venir d'apparaître). */
  private focaliser(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }

  /** Exécute une action puis recharge la liste ; l'erreur de l'API (en français) est affichée telle quelle. */
  private async executer(action: () => Promise<void>): Promise<void> {
    if (this.enCours()) {
      return; // les boutons restent « aria-disabled » (ils gardent le focus) : on bloque ici le double envoi
    }
    this.enCours.set(true);
    this.erreur.set(null);
    this.message.set(null);
    try {
      await action();
      await this.charger();
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.enCours.set(false);
    }
  }
}
