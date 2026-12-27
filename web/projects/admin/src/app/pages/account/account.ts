import {
  Component,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { UiAvatar, UiBadge, capitalize, relativeDate } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { BoMobileBar } from '../../layout/bo-mobile-bar';
import { BoPageHeader } from '../../layout/bo-page-header';
import { roleLabel } from '../../layout/navigation';
import { wideScreen } from '../../shared/wide-screen';
import { PasswordForm } from '../password/password-form';
import { AccountService, AccountSession } from './account.service';

const NAME_MAX = 100;

/**
 * « Mon compte » (SPEC 001.2) : identité en lecture seule, nom modifiable, mot de passe, sessions ouvertes et
 * déconnexion. Maquettes `BO-Mobile-Compte` / `BO-PC-Compte` ; les textes sans maquette restent `[À CONFIRMER]`.
 */
@Component({
  selector: 'bo-account',
  imports: [BoMobileBar, BoPageHeader, PasswordForm, UiAvatar, UiBadge],
  templateUrl: './account.html',
})
export class Account implements OnInit {
  private readonly service = inject(AccountService);
  private readonly injector = inject(Injector);
  protected readonly session = inject(SessionService);
  protected readonly roleLabel = roleLabel;

  protected readonly wide = wideScreen();
  /** Sur ordinateur, « Enregistrer » reste grisé tant que le nom est vide ou inchangé. */
  protected readonly nameUnchanged = computed(() => {
    const name = this.name().trim();
    return this.wide() && (!name || name === this.session.user()?.name);
  });
  readonly nameMax = NAME_MAX;
  readonly name = signal('');
  readonly nameSaving = signal(false);
  readonly nameError = signal<string | null>(null);
  readonly nameStatus = signal('');
  readonly passwordStatus = signal('');

  readonly sessions = signal<AccountSession[]>([]);
  readonly sessionsLoaded = signal(false);
  readonly sessionsError = signal<string | null>(null);
  readonly sessionsStatus = signal('');
  readonly others = computed(() => this.sessions().filter((s) => !s.current));

  async ngOnInit(): Promise<void> {
    await this.session.load();
    this.name.set(this.session.user()?.name ?? '');
    await this.loadSessions();
  }

  enterName(event: Event): void {
    this.name.set((event.target as HTMLInputElement).value);
  }

  async saveName(event: Event): Promise<void> {
    event.preventDefault();
    // Un nom vide validé au clavier dit pourquoi ; seul l'inchangé est ignoré.
    if (this.nameSaving() || (this.wide() && this.name().trim() === this.session.user()?.name)) {
      return;
    }
    const stripped = this.name().trim();
    this.nameStatus.set('');
    if (stripped.length === 0 || stripped.length > NAME_MAX) {
      this.nameError.set(
        stripped.length === 0
          ? 'Saisissez votre nom.'
          : `Le nom ne doit pas dépasser ${NAME_MAX} caractères.`,
      );
      this.focus('account-name');
      return;
    }
    this.nameSaving.set(true);
    this.nameError.set(null);
    try {
      const me = await this.service.rename(stripped);
      this.name.set(me.name);
      this.nameStatus.set(this.wide() ? 'Nom enregistré' : 'Nom enregistré.');
      if (!this.wide()) {
        this.focus('account-name'); // le bouton disparaît : le focus ne doit pas retomber sur la page
      }
    } catch (error) {
      this.nameError.set(messageError(error));
      this.focus('account-name');
    } finally {
      this.nameSaving.set(false);
    }
  }

  passwordSaved(): void {
    this.passwordStatus.set(
      this.wide()
        ? 'Mot de passe défini, autres sessions fermées'
        : 'Mot de passe enregistré. Vos autres sessions ont été fermées.',
    );
    void this.loadSessions();
  }

  async loadSessions(): Promise<void> {
    try {
      this.sessions.set(await this.service.sessions());
      this.sessionsError.set(null);
    } catch (error) {
      this.sessionsError.set(messageError(error));
    } finally {
      this.sessionsLoaded.set(true);
    }
  }

  async closeSession(session: AccountSession): Promise<void> {
    this.sessionsStatus.set('');
    try {
      await this.service.revokeOne(session.id);
      this.sessionsStatus.set(this.wide() ? 'Session fermée' : 'Session fermée.');
      await this.loadSessions();
    } catch (error) {
      this.sessionsError.set(messageError(error));
    }
  }

  async closeOthers(): Promise<void> {
    this.sessionsStatus.set('');
    try {
      await this.service.revokeOthers();
      this.sessionsStatus.set(
        this.wide() ? 'Autres sessions fermées' : 'Les autres sessions ont été fermées.',
      );
      await this.loadSessions();
    } catch (error) {
      this.sessionsError.set(messageError(error));
    }
  }

  device(session: AccountSession): string {
    return session.device || 'Appareil non identifié';
  }

  activity(session: AccountSession): string {
    // « Il y a 2 jours », « Il y a 3 semaines » (planches « Mon compte ») ; au-delà d'un mois, la date.
    const days = Math.floor((Date.now() - new Date(session.lastActivity).getTime()) / 86_400_000);
    if (days >= 30 || days < 2) {
      return capitalize(relativeDate(session.lastActivity));
    }
    const weeks = Math.floor(days / 7);
    return weeks === 0 ? `Il y a ${days} jours` : `Il y a ${weeks} semaine${weeks > 1 ? 's' : ''}`;
  }

  private focus(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }
}
