import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { UiAvatar, UiBadge, UiIcon } from 'ui';
import { SessionService } from '../auth/session.service';
import { roleLabel } from './navigation';
import { NavigationService } from './navigation.service';

/**
 * Menu latéral de l'ordinateur (maquette « BoSidebar »), visible dès 1024 px : logo, groupes de la navigation, puis la
 * carte de la personne connectée (accès à « Mon mot de passe ») et la déconnexion. Entrées à 44 px (maquette : 38 px).
 */
@Component({
  selector: 'bo-sidebar',
  imports: [RouterLink, RouterLinkActive, UiAvatar, UiBadge, UiIcon],
  host: { class: 'hidden lg:block' },
  template: `
    <aside
      class="sticky top-0 flex h-dvh w-[264px] flex-col gap-[18px] bg-navy px-3.5 py-5 text-white"
    >
      <div class="flex items-center gap-2.5 px-2">
        <span
          aria-hidden="true"
          class="flex size-10 items-center justify-center rounded-full bg-white text-xs font-extrabold text-navy"
          >CJD</span
        >
        <div class="flex flex-col leading-tight">
          <span class="text-base font-bold">C.J.D</span>
          <span class="text-[12.5px] text-gold">Backoffice</span>
        </div>
      </div>

      <nav
        aria-label="Menu du backoffice"
        class="flex grow flex-col gap-3 overflow-y-auto px-1 text-navy-text"
      >
        @for (group of navigation.sidebarGroups(); track $index) {
          <div class="flex flex-col gap-0.5" role="group" [attr.aria-label]="group.title || null">
            @if (group.title) {
              <span aria-hidden="true" class="px-3 pb-1.5 text-xs font-semibold text-navy-muted">{{
                group.title
              }}</span>
            }
            @for (entry of group.items; track entry.id) {
              <a
                [routerLink]="entry.route"
                [fragment]="entry.fragment"
                routerLinkActive="bg-white/10 font-semibold text-white"
                ariaCurrentWhenActive="page"
                [routerLinkActiveOptions]="{ exact: true }"
                #active="routerLinkActive"
                class="flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 text-[15px] no-underline hover:bg-white/5 hover:text-white"
              >
                @if (active.isActive) {
                  <span aria-hidden="true" class="-ms-1 size-1.5 shrink-0 bg-gold"></span>
                }
                <span class="grow">{{ entry.label }}</span>
                @if (entry.badge; as badge) {
                  <ui-badge shape="pill" tone="gold">{{ badge }}</ui-badge>
                }
              </a>
            }
          </div>
        }
      </nav>

      <a
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        class="flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 text-[15px] text-navy-text no-underline hover:bg-white/5 hover:text-white"
      >
        <ui-icon name="eye" [size]="18" />
        Voir le site<span class="sr-only"> (nouvel onglet)</span>
      </a>

      @if (session.user(); as user) {
        <div class="flex items-center gap-2.5 rounded-xl bg-white/[0.06] p-3">
          <a
            routerLink="/password"
            class="flex min-h-11 grow items-center gap-2.5 rounded-lg text-navy-text no-underline hover:text-white"
          >
            <ui-avatar [initials]="user.initials" [name]="user.name" [size]="36" />
            <span class="flex min-w-0 grow flex-col leading-tight">
              <span class="truncate text-sm font-medium text-white">{{ user.name }}</span>
              <span class="truncate text-[12.5px] text-navy-muted">{{ roleLabel(user.role) }}</span>
              <span class="sr-only">Mon mot de passe</span>
            </span>
          </a>
          <button
            type="button"
            class="flex size-11 shrink-0 items-center justify-center rounded-lg text-navy-text hover:text-white"
            aria-label="Se déconnecter"
            (click)="session.logout()"
          >
            <ui-icon name="logout" [size]="18" />
          </button>
        </div>
      }
    </aside>
  `,
})
export class BoSidebar {
  protected readonly navigation = inject(NavigationService);
  protected readonly session = inject(SessionService);
  protected readonly roleLabel = roleLabel;
}
