import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Mise en page des écrans hors coque (connexion, ouverture du lien magique, invitation), spec 017 :
 * - sous 1024 px, l'en-tête bleu de la maquette mobile, puis le contenu ;
 * - à partir de 1024 px, la maquette desktop `BO-PC-Connexion` : panneau d'accroche de 560 px à gauche, contenu de
 *   440 px centré à droite (en RTL le panneau passe à droite : propriétés logiques seulement).
 * Le composant pose le seul repère `main` de la page et projette le contenu (le `h1` reste dans la page).
 */
@Component({
  selector: 'bo-auth-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      data-testid="auth-grid"
      class="flex min-h-dvh flex-col bg-sand lg:grid lg:grid-cols-[560px_minmax(0,1fr)]"
    >
      <aside
        data-testid="auth-panel"
        aria-label="Présentation du backoffice"
        class="relative bg-navy px-6 pb-9 pt-10 lg:flex lg:flex-col lg:justify-between lg:overflow-hidden lg:p-14"
      >
        <!-- Décor : petits carrés de la charte (maquettes), sans valeur pour les lecteurs d'écran. -->
        <div
          aria-hidden="true"
          class="absolute end-6 top-8 grid grid-cols-3 gap-[5px] lg:end-14 lg:top-14 lg:gap-2"
        >
          <span class="size-2.5 bg-gold lg:size-4"></span><span class="size-2.5 lg:size-4"></span
          ><span class="size-2.5 bg-blue lg:size-4"></span>
          <span class="size-2.5 bg-blue lg:size-4"></span
          ><span class="size-2.5 bg-gold lg:size-4"></span><span class="size-2.5 lg:size-4"></span>
          <span class="hidden size-4 lg:block"></span
          ><span class="hidden size-4 bg-white lg:block"></span
          ><span class="hidden size-4 bg-blue lg:block"></span>
        </div>

        <!-- Marque : le logo se téléverse dans les paramètres (spec 002) et n'est pas lisible avant la connexion. -->
        <span
          aria-hidden="true"
          class="hidden size-22 items-center justify-center rounded-full bg-white font-heading text-2xl font-extrabold text-navy lg:flex"
          >CJD</span
        >

        <div data-testid="auth-mobile" class="lg:hidden">
          <p class="font-heading text-[28px] font-extrabold leading-tight text-white">
            Backoffice du C.J.D
          </p>
          <p class="mt-4 text-[15px] leading-normal text-white/80">
            Accès réservé aux membres du bureau.
          </p>
        </div>

        <div class="hidden flex-col gap-4 lg:flex">
          <p class="font-heading text-[44px] font-extrabold leading-[1.08] text-balance text-white">
            Le site du club, entre les mains du bureau.
          </p>
          <p class="max-w-105 text-[17px] leading-relaxed text-navy-text">
            Mettez à jour les actions, les résultats et les actualités en français et en arabe,
            depuis votre téléphone ou votre ordinateur.
          </p>
        </div>

        <span class="hidden text-sm text-navy-muted lg:block">
          Accès réservé aux membres du bureau du C.J.D.
        </span>
      </aside>

      <main
        class="mx-auto flex w-full max-w-md flex-col gap-5 px-5 py-7 lg:w-[440px] lg:max-w-none lg:justify-center lg:gap-6 lg:justify-self-center lg:px-0 lg:py-10"
      >
        <ng-content />
      </main>
    </div>
  `,
})
export class BoAuthShell {}
