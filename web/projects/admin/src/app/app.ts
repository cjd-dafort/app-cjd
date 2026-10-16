import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Racine du backoffice : la coque (menu, onglets) vit dans `BoShell`, parent des routes protégées. */
@Component({
  selector: 'bo-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class App {}
