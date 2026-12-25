import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { UiBadge, UiIcon } from 'ui';
import { NavEntry, NavigationService } from './navigation.service';

/**
 * Barre d'onglets du téléphone (maquette « BoTabbar »), fixe en bas sous 1024 px. L'onglet courant est marqué par un
 * carré or et `aria-current="page"` ; la barre respecte la zone sûre de l'écran.
 */
@Component({
  selector: 'bo-tab-bar',
  imports: [RouterLink, UiIcon, UiBadge],
  template: `
    <nav
      aria-label="Navigation du backoffice"
      class="fixed inset-x-0 bottom-0 z-20 grid border-t border-line bg-white px-1 pt-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-gray lg:hidden"
      [style.grid-template-columns]="'repeat(' + navigation.tabs().length + ', minmax(0, 1fr))'"
    >
      @for (tab of navigation.tabs(); track tab.id) {
        <a
          [routerLink]="tab.route"
          [attr.aria-current]="active(tab) ? 'page' : null"
          [class]="active(tab) ? 'font-semibold text-navy' : ''"
          class="relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11.5px] no-underline"
        >
          @if (active(tab)) {
            <span aria-hidden="true" class="absolute top-0 size-1.5 bg-gold"></span>
          }
          @if (tab.badge; as badge) {
            <ui-badge
              shape="count"
              size="sm"
              tone="error"
              class="absolute start-1/2 top-0.5 ms-1"
              >{{ badge }}</ui-badge
            >
          }
          <ui-icon [name]="tab.icon" [weight]="active(tab) && tab.icon !== 'more' ? 2 : null" />
          {{ tab.tabLabel ?? tab.label }}
        </a>
      }
    </nav>
  `,
})
export class BoTabBar {
  protected readonly navigation = inject(NavigationService);
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Onglet de l'écran affiché, sous-pages comprises ; « Plus » pour les écrans qu'il regroupe. */
  protected active(tab: NavEntry): boolean {
    const url = this.url();
    if (tab.id === 'more') {
      return this.navigation.isUnderMore(url);
    }
    const path = url.split(/[?#]/)[0];
    return path === tab.route || (tab.route !== '/' && path.startsWith(tab.route + '/'));
  }
}
