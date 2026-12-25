import { Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { UiAvatar, UiBadge, UiIcon } from 'ui';
import { SessionService } from '../auth/session.service';
import { roleLabel } from './navigation';
import { NavEntryGroup, NavigationService } from './navigation.service';
import { SidebarState } from './sidebar-state';

/** Infobulle du menu réduit : visuelle seulement (le nom accessible est sur le lien ou le bouton). */
const TIP =
  'absolute start-[calc(100%+14px)] top-1/2 z-30 hidden -translate-y-1/2 whitespace-nowrap' +
  ' rounded-lg bg-ink px-2.5 py-1.5 text-[13px] font-medium text-white shadow-lg group-hover:block' +
  ' group-focus-visible:block group-data-[tips=off]/sidebar:hidden';

/** Icône seule du menu réduit (48 × 44 px). */
const ICON_BUTTON =
  'group relative flex h-11 w-12 items-center justify-center rounded-xl no-underline hover:bg-white/5 hover:text-white';

/**
 * Menu latéral de l'ordinateur (maquette « BoSidebar », SPEC 016 puis SPEC 026), visible dès 1024 px.
 *
 * - Déplié (264 px) : logo, « Tableau de bord », puis les menus principaux en accordéon (un seul ouvert, au départ
 *   celui de la page affichée) ; un menu fermé porte le total de ses éléments à traiter.
 * - Réduit (72 px) : logo et icônes seules, infobulles, totaux en pastille, panneau flottant des sous-menus.
 * - L'état réduit est gardé dans le navigateur (`SidebarState`) ; la coque lit le même état pour sa colonne.
 */
@Component({
  selector: 'bo-sidebar',
  imports: [RouterLink, RouterLinkActive, UiAvatar, UiBadge, UiIcon],
  host: {
    class: 'hidden lg:block',
    '(document:click)': 'closeFlyoutOutside($event)',
  },
  template: `
    <aside
      class="group/sidebar sticky top-0 flex h-dvh flex-col gap-[18px] bg-navy py-5 text-white motion-safe:transition-[width]"
      [class]="state.collapsed() ? 'w-[72px] px-3' : 'w-[264px] px-2.5'"
      [attr.data-tips]="tipsHidden() ? 'off' : null"
      (keydown.escape)="tipsHidden.set(true)"
      (mouseout)="tipsHidden.set(false)"
      (focusout)="tipsHidden.set(false)"
    >
      <div
        class="flex"
        [class]="state.collapsed() ? 'flex-col items-center gap-3' : 'items-center gap-2.5 ps-2'"
      >
        <span
          aria-hidden="true"
          class="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold text-navy"
          >CJD</span
        >
        @if (!state.collapsed()) {
          <div class="flex grow flex-col leading-tight">
            <span class="text-base font-bold">C.J.D</span>
            <span class="text-[12.5px] text-gold">Backoffice</span>
          </div>
        }
        <button
          type="button"
          class="group relative flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-white/[0.06] text-navy-text hover:bg-white/[0.12] hover:text-white"
          [attr.aria-expanded]="!state.collapsed()"
          [attr.aria-label]="state.collapsed() ? 'Déplier le menu' : 'Réduire le menu'"
          (click)="toggleCollapsed()"
        >
          <ui-icon
            name="sidebar"
            [size]="20"
            [class]="state.collapsed() ? 'ltr:-scale-x-100' : 'rtl:-scale-x-100'"
          />
          @if (state.collapsed()) {
            <span aria-hidden="true" [class]="tip">Déplier le menu</span>
          }
        </button>
      </div>

      <nav
        aria-label="Menu du backoffice"
        class="flex grow flex-col gap-1 text-navy-text"
        [class]="
          state.collapsed() ? 'items-center overflow-visible' : 'min-h-0 overflow-y-auto px-2'
        "
        (keydown.escape)="closeFlyout(true)"
      >
        @for (group of navigation.sidebarGroups(); track group.id) {
          @if (group.id === 'dashboard') {
            @for (entry of group.items; track entry.id) {
              <a
                [routerLink]="entry.route"
                routerLinkActive="bg-white/10 text-white"
                ariaCurrentWhenActive="page"
                [routerLinkActiveOptions]="{ exact: true }"
                [attr.aria-label]="state.collapsed() ? entry.label : null"
                [class]="
                  state.collapsed()
                    ? iconButton
                    : 'flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] font-semibold no-underline hover:bg-white/5 hover:text-white'
                "
              >
                <ui-icon [name]="entry.icon" [size]="20" />
                @if (state.collapsed()) {
                  <span aria-hidden="true" [class]="tip">{{ entry.label }}</span>
                } @else {
                  <span class="grow">{{ entry.label }}</span>
                }
              </a>
            }
          } @else {
            <div class="relative flex flex-col gap-0.5" (focusout)="closeFlyoutOnBlur($event)">
              <button
                type="button"
                [id]="'menu-button-' + group.id"
                [attr.aria-expanded]="isExpanded(group)"
                [attr.aria-controls]="isExpanded(group) ? 'menu-' + group.id : null"
                (click)="toggleGroup(group, $event)"
                [class]="
                  state.collapsed()
                    ? iconButton +
                      (highlighted(group) ? ' bg-white/[0.12] text-white' : ' text-navy-text')
                    : 'flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-start text-[15px] font-semibold hover:bg-white/5 hover:text-white' +
                      (highlighted(group) ? ' text-white' : ' text-navy-text')
                "
              >
                <ui-icon [name]="group.icon" [size]="20" />
                <!-- Nom accessible tiré du contenu : il contient toujours le texte visible (WCAG 2.5.3). -->
                <span class="sr-only">{{ accessibleName(group) }}</span>
                @if (state.collapsed()) {
                  @if (group.total > 0) {
                    <span
                      aria-hidden="true"
                      class="absolute end-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gold px-1.5 text-[11px] font-bold text-navy ring-2 ring-navy"
                      >{{ group.total }}</span
                    >
                  }
                  @if (flyout() !== group.id) {
                    <span aria-hidden="true" [class]="tip">{{ group.title }}</span>
                  }
                } @else {
                  <span class="grow" aria-hidden="true">{{ group.title }}</span>
                  @if (group.total > 0 && openGroup() !== group.id) {
                    <span
                      aria-hidden="true"
                      class="flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-gold px-[7px] text-xs font-bold text-navy"
                      >{{ group.total }}</span
                    >
                  }
                  <ui-icon
                    name="chevron"
                    [size]="16"
                    class="motion-safe:transition-transform"
                    [class]="openGroup() === group.id ? '-rotate-90' : 'rotate-90'"
                  />
                }
              </button>

              @if (!state.collapsed() && openGroup() === group.id) {
                <div
                  [id]="'menu-' + group.id"
                  role="group"
                  [attr.aria-label]="group.title"
                  class="flex flex-col gap-0.5 pb-1.5"
                >
                  @for (entry of group.items; track entry.id) {
                    <a
                      [routerLink]="entry.route"
                      [fragment]="entry.fragment"
                      routerLinkActive="bg-white/10 font-semibold text-white"
                      ariaCurrentWhenActive="page"
                      [routerLinkActiveOptions]="{ exact: navigation.marksOnlyExact(entry) }"
                      #active="routerLinkActive"
                      class="flex min-h-11 items-center gap-1.5 rounded-[10px] pe-3 ps-11 text-[14.5px] no-underline hover:bg-white/5 hover:text-white"
                    >
                      @if (active.isActive) {
                        <span aria-hidden="true" class="-ms-3 size-1.5 shrink-0 bg-gold"></span>
                      }
                      <span class="grow">{{ entry.label }}</span>
                      @if (entry.badge; as badge) {
                        <ui-badge shape="pill" tone="gold">{{ badge }}</ui-badge>
                      }
                    </a>
                  }
                </div>
              }

              @if (state.collapsed() && flyout() === group.id) {
                <div
                  [id]="'menu-' + group.id"
                  role="group"
                  [attr.aria-label]="group.title"
                  class="absolute start-[calc(100%+14px)] -top-1.5 z-40 flex w-[232px] flex-col gap-0.5 rounded-[14px] border border-line bg-white p-2 shadow-xl"
                >
                  <span
                    aria-hidden="true"
                    class="px-2.5 pb-2 pt-1.5 text-[12.5px] font-semibold text-gray"
                    >{{ group.title }}</span
                  >
                  @for (entry of group.items; track entry.id) {
                    <a
                      [routerLink]="entry.route"
                      [fragment]="entry.fragment"
                      routerLinkActive="bg-blue-soft font-semibold text-navy"
                      ariaCurrentWhenActive="page"
                      [routerLinkActiveOptions]="{ exact: navigation.marksOnlyExact(entry) }"
                      class="flex min-h-11 items-center gap-2.5 rounded-[10px] px-2.5 text-[14.5px] text-ink no-underline hover:bg-sand"
                    >
                      <span class="grow">{{ entry.label }}</span>
                      @if (entry.badge; as badge) {
                        <ui-badge shape="pill" tone="gold">{{ badge }}</ui-badge>
                      }
                    </a>
                  }
                </div>
              }
            </div>
          }
        }
      </nav>

      @if (state.collapsed()) {
        <div class="flex flex-col items-center gap-1 text-navy-text">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            [class]="iconButton"
            aria-label="Voir le site (nouvel onglet)"
          >
            <ui-icon name="eye" [size]="18" />
            <span aria-hidden="true" [class]="tip">Voir le site</span>
          </a>
          @if (session.user(); as user) {
            <!-- Le nom contient les initiales, seul texte affiché en permanence (WCAG 2.5.3, SPEC 027). -->
            <a routerLink="/account" [class]="iconButton">
              <ui-avatar [initials]="user.initials" [name]="user.name" [size]="32" />
              <span class="sr-only">, mon compte, {{ user.initials }}</span>
              <span aria-hidden="true" [class]="tip">{{ user.name }}</span>
            </a>
            <button
              type="button"
              [class]="iconButton"
              aria-label="Se déconnecter"
              (click)="session.logout()"
            >
              <ui-icon name="logout" [size]="18" />
              <span aria-hidden="true" [class]="tip">Se déconnecter</span>
            </button>
          }
        </div>
      } @else {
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
              routerLink="/account"
              class="flex min-h-11 grow items-center gap-2.5 rounded-lg text-navy-text no-underline hover:text-white"
            >
              <ui-avatar [initials]="user.initials" [name]="user.name" [size]="36" />
              <span class="flex min-w-0 grow flex-col leading-tight">
                <span class="truncate text-sm font-medium text-white">{{ user.name }}</span>
                <span class="truncate text-[12.5px] text-navy-muted">{{
                  roleLabel(user.role)
                }}</span>
                <span class="sr-only">Mon compte</span>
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
      }
    </aside>
  `,
})
export class BoSidebar {
  protected readonly navigation = inject(NavigationService);
  protected readonly session = inject(SessionService);
  protected readonly state = inject(SidebarState);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly roleLabel = roleLabel;
  protected readonly tip = TIP;
  protected readonly iconButton = ICON_BUTTON;

  /** Menu ouvert du mode déplié : celui de la page affichée, puis le dernier choisi (FR-002). */
  protected readonly openGroup = signal<string | null>(this.navigation.groupIdFor(this.router.url));
  /** Panneau flottant ouvert du mode réduit (FR-005). */
  protected readonly flyout = signal<string | null>(null);
  /** Échap masque les infobulles jusqu'au prochain déplacement de la souris ou du focus (WCAG 1.4.13). */
  protected readonly tipsHidden = signal(false);

  constructor() {
    const subscription = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.openGroup.set(this.navigation.groupIdFor(event.urlAfterRedirects));
        this.flyout.set(null);
      });
    inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
  }

  protected toggleCollapsed(): void {
    this.flyout.set(null);
    this.state.toggle();
  }

  protected toggleGroup(group: NavEntryGroup, event: Event): void {
    // Le clic ne doit pas atteindre le gestionnaire « clic hors du menu », qui refermerait aussitôt le panneau.
    event.stopPropagation();
    if (this.state.collapsed()) {
      this.flyout.update((open) => (open === group.id ? null : group.id));
    } else {
      this.openGroup.update((open) => (open === group.id ? null : group.id));
    }
  }

  protected isExpanded(group: NavEntryGroup): boolean {
    return this.state.collapsed() ? this.flyout() === group.id : this.openGroup() === group.id;
  }

  /** Menu mis en valeur : celui de la page affichée, ou celui qu'on vient d'ouvrir. */
  protected highlighted(group: NavEntryGroup): boolean {
    return this.navigation.groupIdFor(this.router.url) === group.id || this.isExpanded(group);
  }

  /** Nom lu par les lecteurs d'écran : le titre, puis le total à traiter (le nombre visible est caché). */
  protected accessibleName(group: NavEntryGroup): string {
    if (group.total === 0) {
      return group.title;
    }
    return `${group.title}, ${group.total} ${group.total > 1 ? 'éléments' : 'élément'} à traiter`;
  }

  /** Échap ferme le panneau flottant et rend le focus à son icône. */
  protected closeFlyout(restoreFocus: boolean): void {
    const open = this.flyout();
    if (open === null) {
      return;
    }
    this.flyout.set(null);
    if (restoreFocus) {
      this.host.nativeElement.querySelector<HTMLElement>(`#menu-button-${open}`)?.focus();
    }
  }

  /** Le focus quitte l'icône et son panneau (Tab au clavier) : le panneau se ferme, il ne reste pas devant la page. */
  protected closeFlyoutOnBlur(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    const container = event.currentTarget as HTMLElement;
    if (this.flyout() !== null && next !== null && !container.contains(next)) {
      this.flyout.set(null);
    }
  }

  protected closeFlyoutOutside(event: Event): void {
    if (this.flyout() !== null && !this.host.nativeElement.contains(event.target as Node)) {
      this.flyout.set(null);
    }
  }
}
