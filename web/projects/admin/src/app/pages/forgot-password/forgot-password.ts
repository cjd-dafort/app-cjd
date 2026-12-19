import { Component, Injector, afterNextRender, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { BoAuthShell } from '../../layout/bo-auth-shell';

/**
 * « Mot de passe oublié » (SPEC 001.1, maquettes BO-Mobile-MotDePasse et BO-PC-MotDePasse) : étape 1, demande du lien ;
 * étape 2, « Vérifiez votre boîte e-mail ». L'étape 2 s'affiche sur toute réponse 202, que l'adresse corresponde ou
 * non à un compte (réponse neutre, FR-001).
 */
@Component({
  selector: 'bo-forgot-password',
  imports: [BoAuthShell, RouterLink],
  templateUrl: './forgot-password.html',
})
export class ForgotPassword {
  private readonly session = inject(SessionService);
  private readonly injector = inject(Injector);

  readonly email = signal('');
  readonly sent = signal(false);
  readonly enCours = signal(false);
  readonly errorEmail = signal<string | null>(null);
  readonly errorGeneral = signal<string | null>(null);

  enterEmail(event: Event): void {
    this.email.set((event.target as HTMLInputElement).value);
  }

  async send(event: Event): Promise<void> {
    event.preventDefault();
    if (this.enCours()) {
      return;
    }
    this.errorEmail.set(null);
    this.errorGeneral.set(null);
    const email = this.email().trim();
    if (!email) {
      this.errorEmail.set('Saisissez votre adresse e-mail.');
      this.focus('email');
      return;
    }
    this.enCours.set(true);
    try {
      await this.session.requestLink(email, 'PASSWORD_RESET');
      this.sent.set(true);
      this.focus('confirmation-sent');
    } catch (error) {
      this.errorGeneral.set(messageError(error));
    } finally {
      this.enCours.set(false);
    }
  }

  otherAddress(): void {
    this.sent.set(false);
    this.focus('email');
  }

  /** Place le focus une fois la vue mise à jour (l'élément visé peut venir d'apparaître). */
  private focus(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }
}
