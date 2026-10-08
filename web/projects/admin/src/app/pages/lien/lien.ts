import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { messageErreur } from '../../auth/erreurs';
import { SessionService } from '../../auth/session.service';

/**
 * Page ouverte depuis l'e-mail (`/admin/connexion/lien/:jeton`). Elle seule consomme le jeton, par POST : ouvrir
 * l'URL n'a aucun effet de bord tant que cette page ne s'exécute pas, ce qui protège contre les prélecteurs de liens.
 */
@Component({
  selector: 'bo-lien',
  imports: [RouterLink],
  templateUrl: './lien.html',
})
export class Lien implements OnInit {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  readonly jeton = input.required<string>();
  readonly erreur = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      const reponse = await this.session.consommerLien(this.jeton());
      // replaceUrl : l'adresse contenant le jeton ne reste pas dans l'historique du navigateur.
      await this.router.navigateByUrl(reponse.destination === 'MOT_DE_PASSE' ? '/mot-de-passe' : '/', {
        replaceUrl: true,
      });
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }
}
