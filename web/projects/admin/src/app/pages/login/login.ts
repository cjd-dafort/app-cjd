import { BoAuthShell } from '../../layout/bo-auth-shell';
import { Component, Injector, afterNextRender, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';

/** Écran « Connexion » (maquette BO mobile · Connexion) : lien magique ou mot de passe. */
@Component({
  selector: 'bo-login',
  imports: [BoAuthShell],
  templateUrl: './login.html',
})
export class Login {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  readonly mode = signal<'link' | 'password'>('link');
  readonly email = signal('');
  readonly password = signal('');
  readonly sent = signal(false);
  readonly enCours = signal(false);
  /** Erreurs rattachées à un champ (annoncées avec `aria-invalid`) et erreur générale (échec de l'API). */
  readonly errorEmail = signal<string | null>(null);
  readonly errorPassword = signal<string | null>(null);
  readonly errorGeneral = signal<string | null>(null);

  enterEmail(event: Event): void {
    this.email.set((event.target as HTMLInputElement).value);
  }

  enterPassword(event: Event): void {
    this.password.set((event.target as HTMLInputElement).value);
  }

  toggle(): void {
    this.mode.update((mode) => (mode === 'link' ? 'password' : 'link'));
    this.eraseErrors();
    this.password.set('');
  }

  async send(event: Event): Promise<void> {
    event.preventDefault();
    if (this.enCours()) {
      return; // le bouton est « aria-disabled » (il garde le focus) : on bloque ici le double envoi
    }
    this.eraseErrors();
    const email = this.email().trim();
    if (!email) {
      this.errorEmail.set('Saisissez votre adresse e-mail.');
      this.focus('email');
      return;
    }
    if (this.mode() === 'password') {
      if (!this.password()) {
        this.errorPassword.set('Saisissez votre mot de passe.');
        this.focus('password');
        return;
      }
      await this.execute(async () => {
        await this.session.connect(email, this.password());
        await this.router.navigateByUrl('/');
      });
      return;
    }
    await this.execute(async () => {
      await this.session.requestLink(email);
      this.confirmUpload();
    });
  }

  /** « Mot de passe oublié ? » : un lien de connexion qui mène au formulaire de changement de mot de passe. */
  async passwordForgotten(): Promise<void> {
    if (this.enCours()) {
      return;
    }
    this.eraseErrors();
    const email = this.email().trim();
    if (!email) {
      this.errorEmail.set('Saisissez votre adresse e-mail.');
      this.focus('email');
      return;
    }
    await this.execute(async () => {
      await this.session.requestLink(email, 'PASSWORD_RESET');
      this.confirmUpload();
    });
  }

  otherAddress(): void {
    this.sent.set(false);
    this.focus('email');
  }

  /** Le formulaire disparaît : le focus passe au message de confirmation, qui est annoncé. */
  private confirmUpload(): void {
    this.sent.set(true);
    this.focus('confirmation-upload');
  }

  private eraseErrors(): void {
    this.errorEmail.set(null);
    this.errorPassword.set(null);
    this.errorGeneral.set(null);
  }

  /** Place le focus une fois la vue mise à jour (l'élément visé peut venir d'apparaître). */
  private focus(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }

  private async execute(action: () => Promise<void>): Promise<void> {
    this.enCours.set(true);
    try {
      await action();
    } catch (error) {
      this.errorGeneral.set(messageError(error));
    } finally {
      this.enCours.set(false);
    }
  }
}
