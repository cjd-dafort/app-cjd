import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Role } from '../../../auth/auth.models';
import { messageError } from '../../../auth/errors';
import { since } from './activity';
import { User } from './users.models';
import { UsersService } from './users.service';

/** Paramètres · Utilisateurs (maquette BO mobile · Paramètres, section « Utilisateurs ») — administrateur. */
@Component({
  selector: 'bo-users',
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './users.html',
})
export class Users implements OnInit {
  private readonly service = inject(UsersService);
  private readonly injector = inject(Injector);

  readonly users = signal<User[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly enCours = signal(false);
  /**
   * Écran de 1024 px ou plus : tableau (`BO-PC-Parametres`) au lieu de la liste, bouton d'invitation dans l'en-tête de
   * carte. Un seul des deux balisages est dans le DOM à la fois ; les actions et les identifiants sont les mêmes.
   */
  protected readonly wide = signal(false);

  readonly formOpen = signal(false);
  readonly name = signal('');
  readonly email = signal('');
  readonly role = signal<Role>('EDITOR');
  /** Erreurs du formulaire d'invitation, rattachées à leur champ. */
  readonly errorName = signal<string | null>(null);
  readonly errorEmail = signal<string | null>(null);

  /** Ligne dont les actions sont affichées. */
  readonly open = signal<string | null>(null);
  /** Compte dont la désactivation attend une confirmation. */
  readonly aConfirm = signal<User | null>(null);

  readonly count = computed(() => {
    const n = this.users().length;
    return n === 1 ? '1 compte' : `${n} comptes`;
  });

  constructor() {
    if (typeof matchMedia === 'function') {
      const query = matchMedia('(min-width: 64rem)');
      this.wide.set(query.matches);
      const listener = (event: { matches: boolean }) => this.wide.set(event.matches);
      query.addEventListener('change', listener);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', listener));
    }
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    try {
      this.users.set(await this.service.list());
    } catch (error) {
      this.error.set(messageError(error));
    } finally {
      this.loading.set(false);
    }
  }

  labelRole(role: Role): string {
    return { ADMIN: 'Admin', EDITOR: 'Éditeur', TREASURER: 'Trésorier' }[role];
  }

  /** Pastille de rôle : la couleur accompagne le texte, elle ne porte jamais seule le sens. */
  pillClass(role: Role): string {
    return {
      ADMIN: 'bg-navy text-white',
      EDITOR: 'bg-blue/10 text-blue',
      TREASURER: 'bg-success-bg text-success',
    }[role];
  }

  /** Rôles vers lesquels un compte peut passer (SPEC 013 : le trésorier s'ajoute à éditeur et administrateur). */
  otherRoles(u: User): Role[] {
    return (['EDITOR', 'TREASURER', 'ADMIN'] as Role[]).filter((r) => r !== u.role);
  }

  switchLabel(target: Role): string {
    return {
      ADMIN: 'Passer en administrateur',
      EDITOR: 'Passer en éditeur',
      TREASURER: 'Passer en trésorier',
    }[target];
  }

  /** « Lien par e-mail · aujourd'hui », « Invitation envoyée »… (maquette). */
  meta(u: User): string {
    if (u.status === 'INVITED') {
      return 'Invitation envoyée';
    }
    if (u.status === 'DISABLED') {
      return 'Compte désactivé';
    }
    const method = u.loginMethod === 'PASSWORD' ? 'Mot de passe' : 'Lien par e-mail';
    return `${method} · ${since(u.lastActivity)}`;
  }

  /** Colonne « Connexion » du tableau : « Lien par e-mail », « Mot de passe » ou l'état du compte. */
  methodConnection(u: User): string {
    if (u.status === 'INVITED') {
      return 'Invitation envoyée';
    }
    if (u.status === 'DISABLED') {
      return 'Compte désactivé';
    }
    return u.loginMethod === 'PASSWORD' ? 'Mot de passe' : 'Lien par e-mail';
  }

  /** Colonne « Dernière activité » du tableau (« — » pour une invitation en attente). */
  activity(u: User): string {
    return u.status === 'INVITED' ? '—' : since(u.lastActivity);
  }

  classAvatar(u: User): string {
    if (u.status === 'DISABLED') {
      return 'bg-line text-gray';
    }
    if (u.status === 'INVITED') {
      return 'bg-success-bg text-success';
    }
    return u.role === 'ADMIN'
      ? 'bg-gold text-navy'
      : u.role === 'TREASURER'
        ? 'bg-success-bg text-success'
        : 'bg-blue/10 text-blue';
  }

  enterName(event: Event): void {
    this.name.set((event.target as HTMLInputElement).value);
  }

  enterEmail(event: Event): void {
    this.email.set((event.target as HTMLInputElement).value);
  }

  chooseRole(event: Event): void {
    this.role.set((event.target as HTMLSelectElement).value as Role);
  }

  /** Ouvre le formulaire (focus sur le premier champ) ou le ferme (focus rendu au bouton). */
  toggleForm(): void {
    const opens = !this.formOpen();
    this.formOpen.set(opens);
    this.error.set(null);
    this.eraseErrorsForm();
    this.focus(opens ? 'invited-name' : 'button-invite');
  }

  toggleLine(id: string): void {
    this.open.update((current) => (current === id ? null : id));
    this.aConfirm.set(null);
    this.error.set(null);
  }

  async invite(event: Event): Promise<void> {
    event.preventDefault();
    if (this.enCours()) {
      return;
    }
    this.eraseErrorsForm();
    if (!this.name().trim()) {
      this.errorName.set('Saisissez le nom du membre.');
    }
    if (!this.email().trim()) {
      this.errorEmail.set('Saisissez l’adresse e-mail du membre.');
    }
    if (this.errorName() || this.errorEmail()) {
      this.focus(this.errorName() ? 'invited-name' : 'invited-email'); // premier champ en erreur
      return;
    }
    await this.execute(async () => {
      await this.service.invite({
        name: this.name().trim(),
        email: this.email().trim(),
        role: this.role(),
      });
      this.message.set('Invitation envoyée.');
      this.name.set('');
      this.email.set('');
      this.role.set('EDITOR');
      this.formOpen.set(false);
      this.focus('button-invite');
    });
  }

  async changeRole(u: User, target: Role): Promise<void> {
    const names: Record<Role, string> = {
      ADMIN: 'admin',
      EDITOR: 'éditeur',
      TREASURER: 'trésorier',
    };
    await this.execute(async () => {
      await this.service.changeRole(u.id, target);
      this.message.set(`${u.name} est maintenant ${names[target]}.`);
    });
  }

  /** Ouvre la confirmation : le focus va sur « Annuler », le choix le plus sûr pour une action destructive. */
  requestDeactivation(u: User): void {
    this.aConfirm.set(u);
    this.error.set(null);
    this.focus('cancel-deactivation');
  }

  /** Annule : le focus revient au bouton qui avait ouvert la confirmation. */
  cancel(): void {
    const u = this.aConfirm();
    this.aConfirm.set(null);
    if (u) {
      this.focus('disable-' + u.id);
    }
  }

  async confirmDeactivation(): Promise<void> {
    const u = this.aConfirm();
    if (!u) {
      return;
    }
    await this.execute(async () => {
      await this.service.disable(u.id);
      this.message.set(`${u.name} est désactivé : ses sessions sont fermées.`);
    });
    this.aConfirm.set(null);
    this.focus('line-' + u.id); // le bouton « Désactiver » a disparu avec le changement de statut
  }

  async reactivate(u: User): Promise<void> {
    await this.execute(async () => {
      await this.service.reactivate(u.id);
      this.message.set(`${u.name} est réactivé.`);
    });
  }

  async returnValue(u: User): Promise<void> {
    await this.execute(async () => {
      await this.service.returnInvitation(u.id);
      this.message.set('Invitation renvoyée : l’ancien lien ne fonctionne plus.');
    });
  }

  private eraseErrorsForm(): void {
    this.errorName.set(null);
    this.errorEmail.set(null);
  }

  /** Place le focus une fois la vue mise à jour (l'élément visé peut venir d'apparaître). */
  private focus(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }

  /** Exécute une action puis recharge la liste ; l'erreur de l'API (en français) est affichée telle quelle. */
  private async execute(action: () => Promise<void>): Promise<void> {
    if (this.enCours()) {
      return; // les boutons restent « aria-disabled » (ils gardent le focus) : on bloque ici le double envoi
    }
    this.enCours.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await action();
      await this.load();
    } catch (error) {
      this.error.set(messageError(error));
    } finally {
      this.enCours.set(false);
    }
  }
}
