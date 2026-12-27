import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvatarTone, UiAvatar, UiChoice, UiChoiceChips, UiIcon, UiSegmentedTabs, UiTab } from 'ui';
import { Role } from '../../../auth/auth.models';
import { messageError } from '../../../auth/errors';
import { SessionService } from '../../../auth/session.service';
import { BoFormDialog } from '../../../shared/bo-form-dialog';
import { wideScreen } from '../../../shared/wide-screen';
import { since } from './activity';
import { ROLES, ROLE_ORDER, STATUS_CLASSES, STATUS_LABELS, loginMethodLabel } from './users.labels';
import { RolePermission, User } from './users.models';
import { UsersDesktop } from './users-desktop';
import { UsersService } from './users.service';

export type UsersFilter = 'ALL' | 'ADMIN' | 'EDITOR' | 'TREASURER' | 'INVITED';
type Tab = 'accounts' | 'roles';

/**
 * Utilisateurs et rôles (SPEC 001.3 ; `BO-PC-Utilisateurs`, `BO-Mobile-Utilisateurs`) — administrateur.
 * Onglets Comptes / Rôles et permissions ; « Gérer le compte » et « Inviter un membre » en panneau latéral sur grand
 * écran, en fenêtre sur mobile.
 */
@Component({
  selector: 'bo-users',
  imports: [
    RouterLink,
    NgTemplateOutlet,
    UiSegmentedTabs,
    UiChoiceChips,
    UiAvatar,
    UiIcon,
    BoFormDialog,
    UsersDesktop,
  ],
  templateUrl: './users.html',
})
export class Users {
  private readonly service = inject(UsersService);
  private readonly session = inject(SessionService);
  private readonly injector = inject(Injector);

  readonly users = signal<User[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly enCours = signal(false);
  /** Grand écran : tableau et panneau latéral ; sinon liste et fenêtres. */
  protected readonly wide = wideScreen();

  readonly tab = signal<string>('accounts' satisfies Tab);
  readonly filter = signal<UsersFilter>('ALL');
  readonly permissions = signal<RolePermission[]>([]);
  private readonly desktop = viewChild(UsersDesktop);

  /** Compte ouvert dans « Gérer le compte ». */
  readonly selectedId = signal<string | null>(null);
  /** Rôle choisi dans le panneau, avant « Enregistrer le rôle ». */
  readonly draftRole = signal<string | null>(null);
  readonly confirmDisable = signal(false);

  readonly inviteOpen = signal(false);
  readonly name = signal('');
  readonly email = signal('');
  readonly inviteRole = signal<string | null>('EDITOR');
  readonly errorName = signal<string | null>(null);
  readonly errorEmail = signal<string | null>(null);

  readonly tabs = computed<UiTab[]>(() => [
    { value: 'accounts', label: `Comptes (${this.users().length})` },
    { value: 'roles', label: 'Rôles et permissions' },
  ]);

  readonly panelFor = (value: string): string => 'panel-' + value;

  readonly filters: { value: UsersFilter; label: string }[] = [
    { value: 'ALL', label: 'Tous' },
    { value: 'ADMIN', label: 'Administrateurs' },
    { value: 'EDITOR', label: 'Éditeurs' },
    { value: 'TREASURER', label: 'Trésoriers' },
    { value: 'INVITED', label: 'Invitations' },
  ];

  readonly visible = computed(() => {
    const f = this.filter();
    return this.users().filter((u) =>
      f === 'ALL' ? true : f === 'INVITED' ? u.status === 'INVITED' : u.role === f,
    );
  });

  readonly activeAdmins = computed(
    () => this.users().filter((u) => u.role === 'ADMIN' && u.status === 'ACTIVE').length,
  );

  readonly selected = computed(() => this.users().find((u) => u.id === this.selectedId()) ?? null);

  /** Seul administrateur actif : rôle et désactivation bloqués (FR-009). */
  readonly selectedIsLastAdmin = computed(() => {
    const u = this.selected();
    return !!u && u.role === 'ADMIN' && u.status === 'ACTIVE' && this.activeAdmins() <= 1;
  });

  readonly roleChoices = computed<UiChoice[]>(() =>
    ROLE_ORDER.map((r) => ({
      value: r,
      label: ROLES[r].label,
      hint: ROLES[r].desc,
      disabled: this.selectedIsLastAdmin() || this.selected()?.status === 'DISABLED',
    })),
  );

  readonly inviteChoices: UiChoice[] = ROLE_ORDER.map((r) => ({
    value: r,
    label: ROLES[r].label,
    hint: ROLES[r].desc,
  }));

  constructor() {
    // Sur ordinateur, la vue a ses propres appels : la mise en page mobile ne charge que lorsqu'elle est affichée.
    effect(() => {
      if (!this.wide()) {
        untracked(() => void this.load());
      }
    });
    effect(() => {
      if (!this.wide() && this.tab() === 'roles') {
        untracked(() => void this.loadPermissions());
      }
    });
  }

  /** Matrice lue à la première ouverture de l'onglet. */
  private async loadPermissions(): Promise<void> {
    try {
      this.permissions.set(await this.service.roles());
    } catch (error) {
      this.error.set(messageError(error));
    }
  }

  hasUnsavedChanges(): boolean {
    return this.desktop()?.hasUnsavedChanges() ?? false;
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
    return ROLES[role].label;
  }

  pillClass(role: Role): string {
    return ROLES[role].pill;
  }

  statusLabel(u: User): string {
    return STATUS_LABELS[u.status];
  }

  statusClass(u: User): string {
    return STATUS_CLASSES[u.status];
  }

  /** Couleur d'avatar par rôle (maquette : admin or, éditeur vert, trésorier jaune) ; gris si désactivé. */
  avatarTone(u: User): AvatarTone {
    if (u.status === 'DISABLED') {
      return 'neutral';
    }
    return u.role === 'ADMIN' ? 'gold' : u.role === 'TREASURER' ? 'yellow' : 'success';
  }

  /** Compte de la personne connectée : « (vous) », et pas de « Désactiver le compte » (maquette). */
  isMe(u: User): boolean {
    return u.id === this.session.user()?.id;
  }

  /** Teinte de l'avatar du panneau : suit le rôle choisi avant enregistrement (maquette). */
  draftTone(u: User): AvatarTone {
    return this.avatarTone({ ...u, role: (this.draftRole() as Role | null) ?? u.role });
  }

  readonly method = loginMethodLabel;

  activity(u: User): string {
    return u.status === 'INVITED' ? '—' : since(u.lastActivity);
  }

  adminsNotice(): string {
    const n = this.activeAdmins();
    return n === 1
      ? '1 administrateur actif · il doit toujours en rester au moins un.'
      : `${n} administrateurs actifs · il doit toujours en rester au moins un.`;
  }

  setFilter(value: UsersFilter): void {
    this.filter.set(value);
  }

  /** Ouvre « Gérer le compte » (ferme l'invitation). */
  manage(u: User): void {
    this.inviteOpen.set(false);
    this.selectedId.set(u.id);
    this.draftRole.set(u.role);
    this.confirmDisable.set(false);
    this.error.set(null);
    this.message.set(null);
    this.focus('manage-title');
  }

  closeManage(): void {
    const id = this.selectedId();
    this.selectedId.set(null);
    this.confirmDisable.set(false);
    if (id) {
      this.focus('manage-' + id);
    }
  }

  openInvite(): void {
    this.tab.set('accounts');
    this.selectedId.set(null);
    this.inviteOpen.set(true);
    this.error.set(null);
    this.message.set(null);
    this.errorName.set(null);
    this.errorEmail.set(null);
    this.focus('invited-name');
  }

  closeInvite(): void {
    this.inviteOpen.set(false);
    this.focus('button-invite');
  }

  enterName(event: Event): void {
    this.name.set((event.target as HTMLInputElement).value);
  }

  enterEmail(event: Event): void {
    this.email.set((event.target as HTMLInputElement).value);
  }

  async invite(event: Event): Promise<void> {
    event.preventDefault();
    if (this.enCours()) {
      return;
    }
    this.errorName.set(this.name().trim() ? null : 'Saisissez le nom du membre.');
    this.errorEmail.set(this.email().trim() ? null : 'Saisissez l’adresse e-mail du membre.');
    if (this.errorName() || this.errorEmail()) {
      this.focus(this.errorName() ? 'invited-name' : 'invited-email');
      return;
    }
    const ok = await this.execute(async () => {
      await this.service.invite({
        name: this.name().trim(),
        email: this.email().trim(),
        role: (this.inviteRole() ?? 'EDITOR') as Role,
      });
      this.message.set('Invitation envoyée : le lien est valable 7 jours.');
    });
    if (ok) {
      this.name.set('');
      this.email.set('');
      this.inviteRole.set('EDITOR');
      this.inviteOpen.set(false);
      this.filter.set('ALL');
      this.focus('button-invite');
    }
  }

  async saveRole(): Promise<void> {
    const u = this.selected();
    const target = this.draftRole() as Role | null;
    if (!u || !target || target === u.role || this.selectedIsLastAdmin()) {
      return;
    }
    const self = u.id === this.session.user()?.id;
    const ok = await this.execute(async () => {
      await this.service.changeRole(u.id, target);
      this.message.set(
        `${u.name} est maintenant ${ROLES[target].label.toLowerCase()} : ses sessions sont fermées.`,
      );
    });
    if (ok && self) {
      await this.session.logout();
    }
  }

  async resendInvitation(): Promise<void> {
    const u = this.selected();
    if (!u) {
      return;
    }
    await this.execute(async () => {
      await this.service.returnInvitation(u.id);
      this.message.set('Invitation renvoyée : l’ancien lien ne fonctionne plus.');
    });
  }

  async revokeSessions(): Promise<void> {
    const u = this.selected();
    if (!u) {
      return;
    }
    const self = u.id === this.session.user()?.id;
    const ok = await this.execute(async () => {
      await this.service.revokeSessions(u.id);
      this.message.set(`Toutes les sessions de ${u.name} sont fermées.`);
    });
    if (ok && self) {
      await this.session.logout();
    }
  }

  requestDisable(): void {
    if (this.selectedIsLastAdmin()) {
      return;
    }
    this.confirmDisable.set(true);
    this.focus('cancel-deactivation');
  }

  cancelDisable(): void {
    this.confirmDisable.set(false);
    this.focus('disable-account');
  }

  async disable(): Promise<void> {
    const u = this.selected();
    if (!u) {
      return;
    }
    const self = u.id === this.session.user()?.id;
    const ok = await this.execute(async () => {
      await this.service.disable(u.id);
      this.message.set(`${u.name} est désactivé : ses sessions sont fermées.`);
    });
    this.confirmDisable.set(false);
    if (ok && self) {
      await this.session.logout();
    }
  }

  async reactivate(): Promise<void> {
    const u = this.selected();
    if (!u) {
      return;
    }
    await this.execute(async () => {
      await this.service.reactivate(u.id);
      this.message.set(`${u.name} est réactivé.`);
    });
  }

  /** Place le focus une fois la vue mise à jour (l'élément visé peut venir d'apparaître). */
  private focus(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }

  /** Exécute une action puis recharge la liste ; l'erreur de l'API (en français) est affichée telle quelle. */
  private async execute(action: () => Promise<void>): Promise<boolean> {
    if (this.enCours()) {
      return false;
    }
    this.enCours.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await action();
      await this.load();
      const u = this.selected();
      if (u) {
        this.draftRole.set(u.role);
      }
      return true;
    } catch (error) {
      this.error.set(messageError(error));
      return false;
    } finally {
      this.enCours.set(false);
    }
  }
}
