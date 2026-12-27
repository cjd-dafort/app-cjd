import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import {
  ListColumn,
  ListExportFormat,
  ListFilter,
  ListTab,
  UiAvatar,
  UiCell,
  UiDataList,
  UiIcon,
  capitalize,
} from 'ui';
import { Role } from '../../../auth/auth.models';
import { messageError } from '../../../auth/errors';
import { SessionService } from '../../../auth/session.service';
import { ListState } from '../../../shared/list/list-state';
import { saveBlob } from '../../../shared/save-blob';
import { LeaveConfirm, warnBeforeUnload } from '../../../shared/unsaved-changes';
import { since } from './activity';
import { RolesTable } from './roles-table';
import { ROLES, ROLE_ORDER, STATUS_CLASSES, STATUS_LABELS, loginMethodLabel } from './users.labels';
import { User } from './users.models';
import { matching, searched } from './users-query';
import { UsersService } from './users.service';

const COLUMNS: ListColumn[] = [
  { key: 'name', label: 'Personne', width: 'auto', sortable: true, title: true },
  { key: 'role', label: 'Rôle', width: '17%', sortable: true },
  { key: 'status', label: 'Statut', width: '19%', sortable: true },
  { key: 'method', label: 'Connexion', width: '16%', priority: 'secondary' },
  { key: 'activity', label: 'Dernière activité', width: '19%', sortable: true },
];

const TABS = [
  { key: 'ALL', label: 'Tous' },
  { key: 'ADMIN', label: 'Administrateurs' },
  { key: 'EDITOR', label: 'Éditeurs' },
  { key: 'TREASURER', label: 'Trésoriers' },
];

const EMAIL = /^\S+@\S+\.\S+$/;

/**
 * Utilisateurs et rôles sur ordinateur (SPEC 031, `BO-PC-Utilisateurs`) : liste commune des comptes avec sa fiche,
 * invitation en panneau, matrice des rôles.
 */
@Component({
  selector: 'bo-users-desktop',
  imports: [RolesTable, UiAvatar, UiCell, UiDataList, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './users-desktop.html',
})
export class UsersDesktop {
  private readonly service = inject(UsersService);
  private readonly session = inject(SessionService);
  private readonly leave = inject(LeaveConfirm);
  private readonly document = inject(DOCUMENT);
  private readonly table = viewChild(UiDataList);

  private readonly all = signal<User[] | null>(null);

  readonly list = new ListState<User>(
    {
      id: (user) => user.id,
      load: async (query) => {
        const users = this.all() ?? (await this.service.list());
        this.all.set(users);
        const found = matching(users, query);
        const inSearch = searched(users, query);
        const page = Math.min(query.page, Math.max(0, Math.ceil(found.length / query.size) - 1));
        return {
          items: found.slice(page * query.size, (page + 1) * query.size),
          page,
          total: found.length,
          tabs: Object.fromEntries(
            TABS.map((t) => [
              t.key,
              inSearch.filter((u) => t.key === 'ALL' || u.role === t.key).length,
            ]),
          ),
        };
      },
      ids: async (query) => matching(this.all() ?? [], query).map((u) => u.id),
      message: messageError,
    },
    { tab: 'ALL', sort: 'name', direction: 'asc' },
  );

  readonly view = signal<'accounts' | 'roles'>('accounts');
  readonly views = [
    { key: 'accounts' as const, label: 'Comptes' },
    { key: 'roles' as const, label: 'Rôles et permissions' },
  ];

  readonly message = signal('');
  readonly failed = signal(false);
  readonly busy = signal(false);
  readonly exporting = signal(false);

  /** Rôle choisi dans la fiche, tant qu'il n'est pas enregistré ; `null` : celui du compte. */
  private readonly chosen = signal<Role | null>(null);
  readonly confirming = signal(false);

  readonly inviting = signal(false);
  readonly name = signal('');
  readonly email = signal('');
  readonly inviteRole = signal<Role>('EDITOR');
  readonly errorName = signal<string | null>(null);
  readonly errorEmail = signal<string | null>(null);

  protected readonly button =
    'min-h-11 rounded-[10px] border border-button-line bg-white px-3.5 font-medium text-navy hover:bg-sand';
  protected readonly columns = COLUMNS;
  protected readonly roles = ROLES;
  protected readonly roleOrder = ROLE_ORDER;
  protected readonly method = loginMethodLabel;
  protected readonly actions = [{ key: 'sessions', label: 'Fermer les sessions' }];
  protected readonly rowId = (u: User) => u.id;
  protected readonly rowLabel = (u: User) => u.name;

  protected readonly tabs = computed<ListTab[]>(() =>
    TABS.map((t) => ({ ...t, count: this.list.tabs()[t.key] ?? null })),
  );

  protected readonly filters = computed<ListFilter[]>(() => [
    {
      key: 'status',
      label: 'Statut',
      value: this.list.filters()['status'] ?? '',
      options: Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
    },
  ]);

  readonly detail = computed(() => this.all()?.find((u) => u.id === this.list.openId()) ?? null);
  readonly draftRole = computed(() => this.chosen() ?? this.detail()?.role ?? null);

  /** Seul administrateur actif : rôle et désactivation bloqués (FR-009). */
  readonly lastAdmin = computed(() => {
    const u = this.detail();
    const admins = this.all()?.filter((a) => a.role === 'ADMIN' && a.status === 'ACTIVE') ?? [];
    return !!u && u.role === 'ADMIN' && u.status === 'ACTIVE' && admins.length <= 1;
  });

  private readonly dirty = () => {
    const u = this.detail();
    const role = !!u && !!this.chosen() && this.chosen() !== u.role;
    return role || (this.inviting() && !!(this.name().trim() || this.email().trim()));
  };

  constructor() {
    warnBeforeUnload(this.dirty);
  }

  hasUnsavedChanges(): boolean {
    return this.dirty();
  }

  protected roleLabel(role: Role): string {
    return ROLES[role].label;
  }

  protected statusLabel(u: User): string {
    return STATUS_LABELS[u.status];
  }

  protected statusClass(u: User): string {
    return STATUS_CLASSES[u.status];
  }

  protected isMe(u: User): boolean {
    return u.id === this.session.user()?.id;
  }

  protected activity(u: User): string {
    return u.status === 'INVITED' ? '—' : capitalize(since(u.lastActivity));
  }

  /** Ce qui remplace la fiche ou l'invitation abandonne la saisie : la question d'abord (SPEC 011.3). */
  private async leaving(next: () => void): Promise<void> {
    if (this.dirty() && !(await this.leave.ask())) {
      return;
    }
    this.chosen.set(null);
    this.confirming.set(false);
    this.inviting.set(false);
    next();
  }

  protected openRow(id: string): void {
    void this.leaving(() => this.list.open(id));
  }

  protected closeDetail(): void {
    void this.leaving(() => this.list.close());
  }

  protected step(offset: -1 | 1): void {
    void this.leaving(() => void this.list.step(offset));
  }

  protected chooseView(view: 'accounts' | 'roles'): void {
    void this.leaving(() => {
      this.list.close();
      this.view.set(view);
    });
  }

  protected viewKeys(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const next = this.view() === 'accounts' ? 'roles' : 'accounts';
      this.document.getElementById(`users-tab-${next}`)?.focus();
      this.chooseView(next);
    }
  }

  protected choose(role: Role): void {
    this.chosen.set(role);
  }

  openInvite(): void {
    void this.leaving(() => {
      this.view.set('accounts');
      this.list.close();
      this.name.set('');
      this.email.set('');
      this.inviteRole.set('EDITOR');
      this.errorName.set(null);
      this.errorEmail.set(null);
      this.say('');
      this.inviting.set(true);
      this.focus('invited-name');
    });
  }

  protected closeInvite(): void {
    void this.leaving(() => this.focus('button-invite'));
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async invite(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) {
      return;
    }
    const email = this.email().trim();
    this.errorName.set(this.name().trim() ? null : 'Saisissez le nom du membre.');
    this.errorEmail.set(EMAIL.test(email) ? null : 'Saisissez une adresse e-mail valide.');
    if (this.errorName() || this.errorEmail()) {
      this.focus(this.errorName() ? 'invited-name' : 'invited-email');
      return;
    }
    const sent = await this.run(
      () => this.service.invite({ name: this.name().trim(), email, role: this.inviteRole() }),
      'Invitation envoyée, valable 7 jours',
    );
    if (sent) {
      this.inviting.set(false);
      this.focus('button-invite');
    }
  }

  protected async saveRole(): Promise<void> {
    const u = this.detail();
    const role = this.draftRole();
    if (!u || !role || role === u.role || this.lastAdmin()) {
      return;
    }
    if (
      await this.run(
        () => this.service.changeRole(u.id, role),
        `Rôle enregistré : ${ROLES[role].label}`,
      )
    ) {
      this.chosen.set(null);
      await this.leaveIfSelf(u);
    }
  }

  protected async resend(u: User): Promise<void> {
    await this.run(() => this.service.returnInvitation(u.id), 'Invitation renvoyée');
  }

  protected async revoke(u: User): Promise<void> {
    if (
      await this.run(() => this.service.revokeSessions(u.id), 'Toutes ses sessions sont fermées')
    ) {
      await this.leaveIfSelf(u);
    }
  }

  protected askDisable(): void {
    this.confirming.set(true);
    this.focus('cancel-deactivation');
  }

  protected cancelDisable(): void {
    this.confirming.set(false);
    this.focus('disable-account');
  }

  protected async disable(u: User): Promise<void> {
    const done = await this.run(() => this.service.disable(u.id), 'Compte désactivé');
    this.confirming.set(false);
    if (done) {
      this.focus('list-detail-title'); // le bouton « Désactiver » a disparu
      this.chosen.set(null);
      await this.leaveIfSelf(u);
    }
  }

  protected async reactivate(u: User): Promise<void> {
    if (await this.run(() => this.service.reactivate(u.id), 'Compte réactivé')) {
      this.focus('list-detail-title');
    }
  }

  /** Barre de sélection : son propre compte en dernier, sinon les appels suivants seraient refusés (R4). */
  protected async revokeSelected(): Promise<void> {
    const me = this.session.user()?.id;
    const ids = [...this.list.selection()].sort((a, b) => Number(a === me) - Number(b === me));
    if (!ids.length) {
      return;
    }
    const done = await this.run(
      async () => {
        for (const id of ids) {
          await this.service.revokeSessions(id);
        }
      },
      ids.length > 1
        ? `Sessions de ${ids.length} comptes fermées`
        : 'Toutes ses sessions sont fermées',
    );
    if (done) {
      this.list.unselect();
      this.table()?.focusList(); // la barre de sélection a disparu
      if (me && ids.includes(me)) {
        await this.session.logout();
      }
    }
  }

  protected async export(format: ListExportFormat): Promise<void> {
    if (this.exporting()) {
      return;
    }
    this.exporting.set(true);
    this.say('Export en cours…');
    try {
      const query = this.list.current();
      const selection = new Set(this.list.selection());
      const ids = matching(this.all() ?? [], query)
        .map((u) => u.id)
        .filter((id) => !selection.size || selection.has(id));
      const file = await this.service.exportUsers(format, ids);
      saveBlob(file, `comptes.${format}`, this.document);
      this.say(`Export ${format === 'pdf' ? 'PDF' : 'Excel'} téléchargé.`);
    } catch {
      this.say('Les comptes n’ont pas pu être exportés. Réessayez.', true);
    } finally {
      this.exporting.set(false);
    }
  }

  private async leaveIfSelf(u: User): Promise<void> {
    if (this.isMe(u)) {
      await this.session.logout();
    }
  }

  private say(message: string, failed = false): void {
    this.message.set(message);
    this.failed.set(failed);
  }

  private focus(id: string): void {
    setTimeout(() => this.document.getElementById(id)?.focus());
  }

  private async run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    if (this.busy()) {
      return false;
    }
    this.busy.set(true);
    this.say('');
    let done = false;
    try {
      await action();
      this.say(success);
      done = true;
    } catch (error) {
      this.say(messageError(error), true);
    }
    // Relu même après un échec : une partie de l'action a pu passer. Les anciennes lignes restent affichées en
    // attendant : la fiche et le bouton focalisé ne disparaissent pas.
    try {
      this.all.set(await this.service.list());
    } catch {
      this.all.set(null);
    }
    await this.list.reload();
    this.busy.set(false);
    return done;
  }
}
