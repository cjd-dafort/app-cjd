import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { BoCardShell } from '../../layout/bo-card-shell';
import { PasswordForm } from './password-form';

/**
 * Nouveau mot de passe (SPEC 001.1, planches BO-Mobile-MotDePasse / BO-PC-MotDePasse ; US2.4 et US4.2 de la SPEC 001) :
 * page autonome hors coque. Le formulaire (saisie, confirmation, solidité indicative, 10 caractères minimum) est
 * partagé avec l'écran « Mon compte » (SPEC 001.2).
 */
@Component({
  selector: 'bo-password',
  imports: [BoCardShell, RouterLink, PasswordForm],
  templateUrl: './password.html',
})
export class Password {
  private readonly router = inject(Router);

  goHome(): void {
    void this.router.navigateByUrl('/');
  }
}
