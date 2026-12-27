import { Component, input } from '@angular/core';

/**
 * En-tête de page (maquette « BO · PC · Tableau de bord ») : titre à gauche, actions projetées à droite. Il est un
 * `header` de page, pas un repère de la coque : le titre est le `h1` de l'écran.
 */
@Component({
  selector: 'bo-page-header',
  template: `
    <header
      class="flex min-h-[76px] flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line bg-sand px-4 py-3 lg:px-8"
    >
      <div>
        <h1 class="font-heading text-[26px] font-extrabold text-ink">{{ title() }}</h1>
        @if (subtitle()) {
          <p class="text-[13px] text-gray max-lg:hidden">{{ subtitle() }}</p>
        }
      </div>
      <div class="flex flex-wrap items-center gap-3"><ng-content /></div>
    </header>
  `,
})
export class BoPageHeader {
  readonly title = input.required<string>();
  /** Sous le titre, à partir de 1024 px. */
  readonly subtitle = input('');
}
