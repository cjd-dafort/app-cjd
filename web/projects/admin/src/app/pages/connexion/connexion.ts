import { Component, Injector, afterNextRender, inject, signal } from '@angular/core';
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
  private readonly injector = inject(Injector);

  readonly mode = signal<'lien' | 'motDePasse'>('lien');
  readonly email = signal('');
  readonly motDePasse = signal('');
  readonly envoye = signal(false);
  readonly enCours = signal(false);
  /** Erreurs rattachées à un champ (annoncées avec `aria-invalid`) et erreur générale (échec de l'API). */
  readonly erreurEmail = signal<string | null>(null);
  readonly erreurMotDePasse = signal<string | null>(null);
  readonly erreurGenerale = signal<string | null>(null);

  saisirEmail(evenement: Event): void {
    this.email.set((evenement.target as HTMLInputElement).value);
  }

  saisirMotDePasse(evenement: Event): void {
    this.motDePasse.set((evenement.target as HTMLInputElement).value);
  }

  basculer(): void {
    this.mode.update((mode) => (mode === 'lien' ? 'motDePasse' : 'lien'));
    this.effacerErreurs();
    this.motDePasse.set('');
  }

  async envoyer(evenement: Event): Promise<void> {
    evenement.preventDefault();
    if (this.enCours()) {
      return; // le bouton est « aria-disabled » (il garde le focus) : on bloque ici le double envoi
    }
    this.effacerErreurs();
    const email = this.email().trim();
    if (!email) {
      this.erreurEmail.set('Saisissez votre adresse e-mail.');
      this.focaliser('email');
      return;
    }
    if (this.mode() === 'motDePasse') {
      if (!this.motDePasse()) {
        this.erreurMotDePasse.set('Saisissez votre mot de passe.');
        this.focaliser('mot-de-passe');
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
      this.confirmerEnvoi();
    });
  }

  /** « Mot de passe oublié ? » : un lien de connexion qui mène au formulaire de changement de mot de passe. */
  async motDePasseOublie(): Promise<void> {
    if (this.enCours()) {
      return;
    }
    this.effacerErreurs();
    const email = this.email().trim();
    if (!email) {
      this.erreurEmail.set('Saisissez votre adresse e-mail.');
      this.focaliser('email');
      return;
    }
    await this.executer(async () => {
      await this.session.demanderLien(email, 'REINITIALISATION');
      this.confirmerEnvoi();
    });
  }

  autreAdresse(): void {
    this.envoye.set(false);
    this.focaliser('email');
  }

  /** Le formulaire disparaît : le focus passe au message de confirmation, qui est annoncé. */
  private confirmerEnvoi(): void {
    this.envoye.set(true);
    this.focaliser('confirmation-envoi');
  }

  private effacerErreurs(): void {
    this.erreurEmail.set(null);
    this.erreurMotDePasse.set(null);
    this.erreurGenerale.set(null);
  }

  /** Place le focus une fois la vue mise à jour (l'élément visé peut venir d'apparaître). */
  private focaliser(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }

  private async executer(action: () => Promise<void>): Promise<void> {
    this.enCours.set(true);
    try {
      await action();
    } catch (erreur) {
      this.erreurGenerale.set(messageErreur(erreur));
    } finally {
      this.enCours.set(false);
    }
  }
}
