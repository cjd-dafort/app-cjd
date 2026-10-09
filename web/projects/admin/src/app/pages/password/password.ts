import { Component, Injector, afterNextRender, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';

const LENGTH_MINIMUM = 10;

/**
 * Définir ou changer son mot de passe (US2.4 après « Mot de passe oublié ? », US4.2). Pas de maquette dédiée :
 * texte et mise en page `[À CONFIRMER]`, bâtis sur les jetons de la maquette de connexion.
 */
@Component({
  selector: 'bo-password',
  imports: [RouterLink],
  templateUrl: './password.html',
})
export class Password {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  readonly lengthMinimum = LENGTH_MINIMUM;
  readonly password = signal('');
  readonly enCours = signal(false);
  readonly error = signal<string | null>(null);

  enter(event: Event): void {
    this.password.set((event.target as HTMLInputElement).value);
  }

  async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.enCours()) {
      return;
    }
    if (this.password().length < LENGTH_MINIMUM) {
      this.error.set(`Le mot de passe doit contenir au moins ${LENGTH_MINIMUM} caractères.`);
      afterNextRender(() => document.getElementById('new-password')?.focus(), {
        injector: this.injector,
      });
      return;
    }
    this.enCours.set(true);
    this.error.set(null);
    try {
      await this.session.changePassword(this.password());
      await this.router.navigateByUrl('/');
    } catch (error) {
      this.error.set(messageError(error));
    } finally {
      this.enCours.set(false);
    }
  }
}
