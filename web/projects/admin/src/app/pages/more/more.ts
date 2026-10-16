import { Component, DestroyRef, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { UiAvatar, UiBadge, UiIcon } from 'ui';
import { SessionService } from '../../auth/session.service';
import { BoPageHeader } from '../../layout/bo-page-header';
import { roleLabel } from '../../layout/navigation';
import { NavigationService } from '../../layout/navigation.service';

/** Largeur (1024 px) à partir de laquelle le menu latéral remplace la barre d'onglets et cet écran. */
const DESKTOP = '(min-width: 64rem)';

/**
 * Écran « Plus » du téléphone (maquette « BO · Mobile · Plus ») : la carte de la personne connectée, le reste de la
 * navigation par groupes, « Voir le site » et « Se déconnecter ». Sur grand écran il n'a plus lieu d'être : tout est dans
 * le menu latéral, on revient au tableau de bord.
 */
@Component({
  selector: 'bo-more',
  imports: [RouterLink, UiAvatar, UiBadge, UiIcon, BoPageHeader],
  template: `
    <bo-page-header title="Plus" />
    <main class="mx-auto flex max-w-md flex-col gap-5 px-4 pt-3 pb-6">
      @if (session.user(); as user) {
        <a
          routerLink="/password"
          class="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-white p-3.5 no-underline text-ink"
        >
          <ui-avatar [initials]="user.initials" [name]="user.name" [size]="44" />
          <span class="flex min-w-0 grow flex-col">
            <span class="truncate text-base font-semibold">{{ user.name }}</span>
            <span class="text-[13.5px] text-gray"
              >{{ roleLabel(user.role) }} · Mon mot de passe</span
            >
          </span>
          <ui-icon name="chevron" [size]="18" [flip]="true" class="text-gray" />
        </a>
      }

      @for (group of navigation.moreGroups(); track $index) {
        <section [attr.aria-label]="group.title">
          <h2 class="mx-1 mb-2 text-[13.5px] font-semibold text-gray">{{ group.title }}</h2>
          <ul
            class="m-0 list-none overflow-hidden [&_a:focus-visible]:outline-offset-[-3px] [&_button:focus-visible]:outline-offset-[-3px] rounded-2xl border border-line bg-white p-0"
          >
            @for (entry of group.items; track entry.id) {
              <li class="border-b border-line-soft last:border-b-0">
                <a
                  [routerLink]="entry.route"
                  [fragment]="entry.fragment"
                  class="flex min-h-14 items-center gap-3 px-3.5 text-base text-ink no-underline"
                >
                  <span
                    class="flex size-[34px] shrink-0 items-center justify-center rounded-[10px] bg-blue-soft text-blue"
                  >
                    <ui-icon [name]="entry.icon" [size]="18" />
                  </span>
                  <span class="grow">{{ entry.label }}</span>
                  @if (entry.badge; as badge) {
                    <ui-badge tone="warning">{{ badge }}</ui-badge>
                  }
                  <ui-icon name="chevron" [size]="18" [flip]="true" class="text-gray" />
                </a>
              </li>
            }
          </ul>
        </section>
      }

      <ul
        class="m-0 list-none overflow-hidden [&_a:focus-visible]:outline-offset-[-3px] [&_button:focus-visible]:outline-offset-[-3px] rounded-2xl border border-line bg-white p-0"
      >
        <li class="border-b border-line-soft">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            class="flex min-h-14 items-center gap-3 px-3.5 text-base text-ink no-underline"
          >
            <span
              class="flex size-[34px] shrink-0 items-center justify-center rounded-[10px] bg-blue-soft text-blue"
              ><ui-icon name="eye" [size]="18"
            /></span>
            Voir le site<span class="sr-only"> (nouvel onglet)</span>
          </a>
        </li>
        <li>
          <button
            type="button"
            class="flex min-h-14 w-full items-center gap-3 px-3.5 text-start text-base text-error"
            (click)="session.logout()"
          >
            <span
              class="flex size-[34px] shrink-0 items-center justify-center rounded-[10px] bg-error-bg text-error"
              ><ui-icon name="logout" [size]="18"
            /></span>
            Se déconnecter
          </button>
        </li>
      </ul>
    </main>
  `,
})
export class More {
  protected readonly session = inject(SessionService);
  protected readonly navigation = inject(NavigationService);
  protected readonly roleLabel = roleLabel;
  private readonly router = inject(Router);

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia(DESKTOP);
      const leave = () => {
        if (query.matches) {
          void this.router.navigateByUrl('/');
        }
      };
      leave();
      query.addEventListener('change', leave);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', leave));
    }
  }
}
