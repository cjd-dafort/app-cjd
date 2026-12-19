import { BoAuthShell } from '../../layout/bo-auth-shell';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';

/**
 * Page ouverte depuis l'e-mail (`/admin/connexion/lien/:jeton`). Elle seule consomme le jeton, par POST : ouvrir
 * l'URL n'a aucun effet de bord tant que cette page ne s'exécute pas, ce qui protège contre les prélecteurs de liens.
 */
@Component({
  selector: 'bo-link',
  imports: [BoAuthShell, RouterLink],
  templateUrl: './link.html',
})
export class Link implements OnInit {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  readonly token = input.required<string>();
  readonly error = signal<string | null>(null);
  /** Lien inconnu, déjà utilisé, expiré ou remplacé (410) : l'écran propose d'en demander un nouveau. */
  readonly expired = signal(false);

  async ngOnInit(): Promise<void> {
    try {
      const response = await this.session.consumeLink(this.token());
      // replaceUrl : l'adresse contenant le jeton ne reste pas dans l'historique du navigateur.
      await this.router.navigateByUrl(response.destination === 'PASSWORD' ? '/new-password' : '/', {
        replaceUrl: true,
      });
    } catch (error) {
      this.expired.set(error instanceof HttpErrorResponse && error.status === 410);
      this.error.set(messageError(error));
    }
  }
}
