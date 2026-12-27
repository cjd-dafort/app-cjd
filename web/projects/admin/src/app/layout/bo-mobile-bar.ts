import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Barre de titre des pages au téléphone (planches `BO-Mobile-*`) : retour, puis le `h1` de l'écran. */
@Component({
  selector: 'bo-mobile-bar',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block lg:hidden' },
  template: `
    <header class="flex h-[60px] items-center gap-1 border-b border-line bg-white px-2">
      <a
        [routerLink]="back()"
        aria-label="Retour"
        class="flex size-11 shrink-0 items-center justify-center rounded-xl text-navy"
      >
        <svg
          aria-hidden="true"
          class="rtl:rotate-180"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M15 6l-6 6 6 6"></path>
        </svg>
      </a>
      <h1 class="truncate text-[17px] font-semibold text-ink">{{ title() }}</h1>
    </header>
  `,
})
export class BoMobileBar {
  readonly title = input.required<string>();
  readonly back = input('/more');
}
