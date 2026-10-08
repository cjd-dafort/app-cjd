import { Component } from '@angular/core';

/** Tableau de bord — squelette. Écrans réels : SPEC 001 (connexion) puis SPEC 011. */
@Component({
  selector: 'bo-accueil',
  template: `
    <main class="mx-auto max-w-md px-4 py-10">
      <p class="text-sm font-semibold text-bleu">Backoffice C.J.D.</p>
      <h1 class="mt-2 text-2xl font-extrabold text-nuit">Bonjour</h1>
      <p class="mt-2 text-gris">
        Squelette du backoffice. Les écrans arrivent avec les specs 001 à 011.
      </p>
    </main>
  `,
})
export class Accueil {}
