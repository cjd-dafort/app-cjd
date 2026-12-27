import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Mise en page des écrans hors coque (spec 017, puis SPEC 031) :
 * - à partir de 1024 px (`BO-PC-Connexion`, `BO-PC-MotDePasse`) : panneau d'accroche à gauche (5/11), contenu de
 *   400 px centré à droite ; en RTL le panneau passe à droite (propriétés logiques seulement) ;
 * - en dessous, l'en-tête bleu de `BO-Mobile-Connexion` ou, avec `mobileHeader` faux, la simple marque de
 *   `BO-Mobile-MotDePasse`.
 * Le composant pose le seul repère `main` de la page et projette le contenu (le `h1` reste dans la page).
 */
@Component({
  selector: 'bo-auth-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      data-testid="auth-grid"
      class="flex min-h-dvh flex-col bg-sand lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
    >
      <aside
        data-testid="auth-panel"
        aria-label="Présentation du backoffice"
        class="relative bg-navy px-6 pb-9 pt-10 lg:flex lg:flex-col lg:justify-between lg:gap-6 lg:px-14 lg:py-12"
        [class.max-lg:hidden]="!mobileHeader()"
      >
        <!-- Décor du téléphone : petits carrés de la charte, sans valeur pour les lecteurs d'écran. -->
        <div aria-hidden="true" class="absolute end-6 top-8 grid grid-cols-3 gap-[5px] lg:hidden">
          <span class="size-2.5 bg-gold"></span><span class="size-2.5"></span
          ><span class="size-2.5 bg-blue"></span> <span class="size-2.5 bg-blue"></span
          ><span class="size-2.5 bg-gold"></span><span class="size-2.5"></span>
        </div>

        <div class="hidden items-center gap-3 lg:flex">
          <img
            src="logo-club.png"
            alt="Logo du Club des Jeunes de Dafort"
            class="size-14 rounded-full bg-white"
          />
          <span class="flex flex-col leading-tight">
            <span class="font-heading text-xl font-extrabold text-white">C.J.D</span>
            <span class="text-gold">Backoffice</span>
          </span>
        </div>

        <div data-testid="auth-mobile" class="lg:hidden">
          <img
            src="logo-club.png"
            alt="Logo du Club des Jeunes de Dafort"
            class="mb-4 size-16 rounded-full bg-white"
          />
          <p class="font-heading text-[28px] font-extrabold leading-tight text-white">
            Backoffice du C.J.D
          </p>
          <p class="mt-4 text-[15px] leading-normal text-white/80">
            Accès réservé aux membres du bureau.
          </p>
        </div>

        <div class="hidden max-w-115 flex-col gap-4 lg:flex">
          <p class="font-heading text-[40px] font-extrabold leading-[1.1] text-balance text-white">
            Le site du club, entre les mains du bureau.
          </p>
          <p class="text-base leading-relaxed text-navy-text">
            Mettez à jour les actions, les résultats et les actualités en français et en arabe,
            depuis votre téléphone ou votre ordinateur.
          </p>
        </div>

        <div class="hidden flex-col gap-4 lg:flex">
          <svg aria-hidden="true" class="h-14 w-[round(down,100%,28px)] text-gold opacity-60">
            <defs>
              <pattern id="bo-auth-weave" width="28" height="28" patternUnits="userSpaceOnUse">
                <path
                  d="M14 2 L26 14 L14 26 L2 14 Z"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.4"
                />
                <path d="M14 10 L18 14 L14 18 L10 14 Z" fill="currentColor" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#bo-auth-weave)" />
          </svg>
          <span class="text-sm text-navy-text">
            Accès réservé aux membres du bureau du C.J.D.
          </span>
        </div>
      </aside>

      <main
        class="mx-auto flex w-full flex-col gap-5 lg:w-[400px] lg:max-w-none lg:text-sm lg:justify-center lg:gap-[18px] lg:justify-self-center lg:px-0 lg:py-8"
        [class]="mobileHeader() ? 'max-w-md px-5 py-7' : 'max-w-110 px-6 py-12'"
      >
        @if (!mobileHeader()) {
          <span class="font-heading text-[22px] font-extrabold text-navy lg:hidden"
            >C.J.D. · Backoffice</span
          >
        }
        <ng-content />
      </main>
    </div>
  `,
})
export class BoAuthShell {
  readonly mobileHeader = input(true);
}
