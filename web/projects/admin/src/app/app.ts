import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BoPwaStatus } from './layout/bo-pwa-status';

/**
 * Racine du backoffice : la coque (menu, onglets) vit dans `BoShell`, parent des routes protégées. Les états hors
 * connexion et mise à jour (SPEC 018) sont posés ici pour couvrir aussi les écrans de connexion.
 */
@Component({
  selector: 'bo-root',
  imports: [RouterOutlet, BoPwaStatus],
  template: `<bo-pwa-status /><router-outlet />`,
})
export class App {}
