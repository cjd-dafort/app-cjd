import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Mise en page autonome des planches `BO-Mobile-MotDePasse` et `BO-PC-MotDePasse` (SPEC 001.1) : marque
 * « C.J.D. · Backoffice » sur fond sable ; à partir de 1024 px, le contenu tient dans une carte blanche de 440 px
 * centrée. Pas de menu. Le composant pose le seul repère `main` de la page ; le `h1` reste dans la page.
 */
@Component({
  selector: 'bo-card-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      class="mx-auto flex min-h-dvh w-full max-w-110 flex-col gap-8 px-6 py-12 lg:justify-center lg:gap-7 lg:px-0"
    >
      <span class="font-heading text-[22px] font-extrabold text-navy">C.J.D. · Backoffice</span>
      <div class="flex flex-col gap-4 lg:rounded-card lg:border lg:border-line lg:bg-white lg:p-8">
        <ng-content />
      </div>
    </main>
  `,
})
export class BoCardShell {}
