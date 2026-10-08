import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { messageErreur } from '../../auth/erreurs';
import { SessionService } from '../../auth/session.service';

/** Écran « Connexion » (maquette BO mobile · Connexion) : lien magique ou mot de passe. */
@Component({
  selector: 'bo-connexion',
  templateUrl: './connexion.html',
})
export class Connexion {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  readonly mode = signal<'lien' | 'motDePasse'>('lien');
  readonly email = signal('');
  readonly motDePasse = signal('');
  readonly envoye = signal(false);
  readonly enCours = signal(false);
  readonly erreur = signal<string | null>(null);

  saisirEmail(evenement: Event): void {
    this.email.set((evenement.target as HTMLInputElement).value);
  }

  saisirMotDePasse(evenement: Event): void {
    this.motDePasse.set((evenement.target as HTMLInputElement).value);
  }

  basculer(): void {
    this.mode.update((mode) => (mode === 'lien' ? 'motDePasse' : 'lien'));
    this.erreur.set(null);
    this.motDePasse.set('');
  }

  async envoyer(evenement: Event): Promise<void> {
    evenement.preventDefault();
    const email = this.email().trim();
    if (!email) {
      this.erreur.set('Saisissez votre adresse e-mail.');
      return;
    }
    if (this.mode() === 'motDePasse') {
      if (!this.motDePasse()) {
        this.erreur.set('Saisissez votre mot de passe.');
        return;
      }
      await this.executer(async () => {
        await this.session.connecter(email, this.motDePasse());
        await this.router.navigateByUrl('/');
      });
      return;
    }
    await this.executer(async () => {
      await this.session.demanderLien(email);
      this.envoye.set(true);
    });
  }

  /** « Mot de passe oublié ? » : un lien de connexion qui mène au formulaire de changement de mot de passe. */
  async motDePasseOublie(): Promise<void> {
    const email = this.email().trim();
    if (!email) {
      this.erreur.set('Saisissez votre adresse e-mail.');
      return;
    }
    await this.executer(async () => {
      await this.session.demanderLien(email, 'REINITIALISATION');
      this.envoye.set(true);
    });
  }

  autreAdresse(): void {
    this.envoye.set(false);
  }

  private async executer(action: () => Promise<void>): Promise<void> {
    this.enCours.set(true);
    this.erreur.set(null);
    try {
      await action();
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.enCours.set(false);
    }
  }
}
