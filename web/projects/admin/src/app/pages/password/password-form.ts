import {
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { UiPasswordStrength } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { wideScreen } from '../../shared/wide-screen';

const LENGTH_MINIMUM = 10;

/**
 * Formulaire de mot de passe partagé par `/password` (après « Mot de passe oublié ? ») et `/account` (SPEC 001.2) :
 * une seule logique de validation et d'envoi. Sur ordinateur (SPEC 031), chaque planche a sa présentation : la
 * solidité en texte et l'écart en direct (`BO-PC-MotDePasse`), ou deux règles cochées (`BO-PC-Compte`).
 */
@Component({
  selector: 'bo-password-form',
  imports: [UiPasswordStrength],
  templateUrl: './password-form.html',
})
export class PasswordForm {
  private readonly session = inject(SessionService);
  private readonly injector = inject(Injector);

  readonly submitLabel = input('Définir le mot de passe');
  readonly variant = input<'page' | 'account'>('page');
  /** Émis une fois le mot de passe enregistré. */
  readonly saved = output<void>();

  readonly lengthMinimum = LENGTH_MINIMUM;
  readonly password = signal('');
  readonly confirmation = signal('');
  readonly mismatch = signal(false);
  readonly enCours = signal(false);
  readonly error = signal<string | null>(null);

  protected readonly wide = wideScreen();
  readonly longEnough = computed(() => this.password().length >= LENGTH_MINIMUM);
  readonly identical = computed(() => !!this.password() && this.password() === this.confirmation());
  readonly ready = computed(() => this.longEnough() && this.identical());
  /** Sur ordinateur, le bouton reste grisé tant que les deux règles ne sont pas remplies. */
  protected readonly blocked = computed(() => this.enCours() || (this.wide() && !this.ready()));

  protected readonly rules = computed(() => [
    { label: `Au moins ${LENGTH_MINIMUM} caractères`, met: this.longEnough() },
    { label: 'Les deux saisies sont identiques', met: this.identical() },
  ]);

  /** Aides annoncées avec le champ : elles diffèrent d'un format à l'autre. */
  /** Ce qui explique un bouton grisé sur ordinateur. */
  protected why(): string | null {
    if (!this.wide()) {
      return null;
    }
    return this.variant() === 'page' ? 'password-length' : 'password-rules';
  }

  protected describes(): string | null {
    const ids = this.wide()
      ? this.variant() === 'page'
        ? ['password-length']
        : ['password-rules']
      : ['password-help', 'strength-text'];
    if (this.error()) {
      ids.push('password-error');
    }
    return ids.join(' ') || null;
  }

  enter(event: Event): void {
    this.password.set((event.target as HTMLInputElement).value);
  }

  enterConfirmation(event: Event): void {
    this.confirmation.set((event.target as HTMLInputElement).value);
  }

  async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.blocked()) {
      return;
    }
    if (this.password().length < LENGTH_MINIMUM) {
      this.mismatch.set(false);
      this.error.set(`Le mot de passe doit contenir au moins ${LENGTH_MINIMUM} caractères.`);
      afterNextRender(() => document.getElementById('new-password')?.focus(), {
        injector: this.injector,
      });
      return;
    }
    if (this.password() !== this.confirmation()) {
      this.mismatch.set(true);
      this.error.set('Les deux mots de passe ne sont pas identiques.');
      afterNextRender(() => document.getElementById('confirm-password')?.focus(), {
        injector: this.injector,
      });
      return;
    }
    this.mismatch.set(false);
    this.enCours.set(true);
    this.error.set(null);
    try {
      await this.session.changePassword(this.password());
      this.password.set('');
      this.confirmation.set('');
      this.saved.emit();
    } catch (error) {
      this.error.set(messageError(error));
    } finally {
      this.enCours.set(false);
    }
  }
}
