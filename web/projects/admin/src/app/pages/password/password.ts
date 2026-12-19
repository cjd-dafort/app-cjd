import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PasswordForm } from './password-form';

/**
 * Définir ou changer son mot de passe (US2.4 après « Mot de passe oublié ? », US4.2). Pas de maquette dédiée :
 * texte et mise en page `[À CONFIRMER]`, bâtis sur les jetons de la maquette de connexion. Le formulaire est partagé
 * avec l'écran « Mon compte » (SPEC 001.2).
 */
@Component({
  selector: 'bo-password',
  imports: [RouterLink, PasswordForm],
  templateUrl: './password.html',
})
export class Password {
  private readonly router = inject(Router);

  goHome(): void {
    void this.router.navigateByUrl('/');
  }
}
