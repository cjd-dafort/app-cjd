import { Component, Injector, afterNextRender, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { messageErreur } from '../../auth/erreurs';
import { SessionService } from '../../auth/session.service';

const LONGUEUR_MINIMALE = 10;

/**
 * Définir ou changer son mot de passe (US2.4 après « Mot de passe oublié ? », US4.2). Pas de maquette dédiée :
 * texte et mise en page `[À CONFIRMER]`, bâtis sur les jetons de la maquette de connexion.
 */
@Component({
  selector: 'bo-mot-de-passe',
  imports: [RouterLink],
  templateUrl: './mot-de-passe.html',
})
export class MotDePasse {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  readonly longueurMinimale = LONGUEUR_MINIMALE;
  readonly motDePasse = signal('');
  readonly enCours = signal(false);
  readonly erreur = signal<string | null>(null);

  saisir(evenement: Event): void {
    this.motDePasse.set((evenement.target as HTMLInputElement).value);
  }

  async enregistrer(evenement: Event): Promise<void> {
    evenement.preventDefault();
    if (this.enCours()) {
      return;
    }
    if (this.motDePasse().length < LONGUEUR_MINIMALE) {
      this.erreur.set(`Le mot de passe doit contenir au moins ${LONGUEUR_MINIMALE} caractères.`);
      afterNextRender(() => document.getElementById('nouveau-mot-de-passe')?.focus(), { injector: this.injector });
      return;
    }
    this.enCours.set(true);
    this.erreur.set(null);
    try {
      await this.session.changerMotDePasse(this.motDePasse());
      await this.router.navigateByUrl('/');
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.enCours.set(false);
    }
  }
}
