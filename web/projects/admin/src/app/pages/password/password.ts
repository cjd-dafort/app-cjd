import { Component, Injector, afterNextRender, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { UiPasswordStrength } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { BoAuthShell } from '../../layout/bo-auth-shell';

const LENGTH_MINIMUM = 10;

/**
 * Nouveau mot de passe (SPEC 001.1, étape 3 des maquettes BO-Mobile-MotDePasse / BO-PC-MotDePasse ; US2.4 et US4.2 de
 * la SPEC 001) : saisie et confirmation, solidité indicative, 10 caractères minimum comme seule règle bloquante.
 * La confirmation est vérifiée côté client : l'API ne reçoit qu'un seul mot de passe.
 */
@Component({
  selector: 'bo-password',
  imports: [BoAuthShell, RouterLink, UiPasswordStrength],
  templateUrl: './password.html',
})
export class Password {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  readonly lengthMinimum = LENGTH_MINIMUM;
  readonly password = signal('');
  readonly confirmation = signal('');
  readonly enCours = signal(false);
  readonly error = signal<string | null>(null);
  readonly errorConfirmation = signal<string | null>(null);

  enter(event: Event): void {
    this.password.set((event.target as HTMLInputElement).value);
  }

  confirm(event: Event): void {
    this.confirmation.set((event.target as HTMLInputElement).value);
  }

  async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.enCours()) {
      return;
    }
    this.error.set(null);
    this.errorConfirmation.set(null);
    if (this.password().length < LENGTH_MINIMUM) {
      this.error.set(`Le mot de passe doit contenir au moins ${LENGTH_MINIMUM} caractères.`);
      this.focus('new-password');
      return;
    }
    if (this.password() !== this.confirmation()) {
      this.errorConfirmation.set('Les deux mots de passe ne sont pas identiques.');
      this.focus('confirm-password');
      return;
    }
    this.enCours.set(true);
    try {
      await this.session.changePassword(this.password());
      await this.router.navigateByUrl('/');
    } catch (error) {
      this.error.set(messageError(error));
    } finally {
      this.enCours.set(false);
    }
  }

  private focus(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }
}
