import { Component, inject, signal } from '@angular/core';
import { messageErreur } from '../../auth/erreurs';
import { SessionService } from '../../auth/session.service';

/** Écran « Connexion » (maquette BO mobile · Connexion) : demande d'un lien magique. */
@Component({
  selector: 'bo-connexion',
  templateUrl: './connexion.html',
})
export class Connexion {
  private readonly session = inject(SessionService);

  readonly email = signal('');
  readonly envoye = signal(false);
  readonly enCours = signal(false);
  readonly erreur = signal<string | null>(null);

  saisir(evenement: Event): void {
    this.email.set((evenement.target as HTMLInputElement).value);
  }

  async envoyer(evenement: Event): Promise<void> {
    evenement.preventDefault();
    const email = this.email().trim();
    if (!email) {
      this.erreur.set('Saisissez votre adresse e-mail.');
      return;
    }
    this.enCours.set(true);
    this.erreur.set(null);
    try {
      await this.session.demanderLien(email);
      this.envoye.set(true);
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.enCours.set(false);
    }
  }

  autreAdresse(): void {
    this.envoye.set(false);
  }
}
