import { Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { UiBadge, UiIcon } from 'ui';
import { SessionService } from '../auth/session.service';
import { roleLabel } from './navigation';
import { NavEntryGroup, NavigationService } from './navigation.service';
import { SidebarState } from './sidebar-state';

/** Infobulle du menu réduit : visuelle seulement (le nom accessible est sur le lien ou le bouton). */
const TIP =
  'absolute start-[calc(100%+14px)] top-1/2 z-30 hidden -translate-y-1/2 whitespace-nowrap' +
  ' rounded-lg bg-ink px-2.5 py-1.5 text-[13px] font-medium text-white shadow-lg group-hover:block before:absolute before:inset-y-0 before:end-full before:w-3.5' +
  ' group-focus-visible:block group-data-[tips=off]/sidebar:hidden';

/** Icône seule du menu réduit (48 × 44 px). */
const ICON_BUTTON =
  'group relative flex h-11 w-12 items-center justify-center rounded-xl no-underline hover:bg-white/5 hover:text-white';

/** Ligne du pied de menu déplié. */
const FOOT_ROW =
  'flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] no-underline hover:bg-white/5 hover:text-white';

/**
 * Menu latéral de l'ordinateur (maquette « BoSidebar », SPEC 016 puis SPEC 026), visible dès 1024 px.
 *
 * - Déplié (264 px) : logo, « Tableau de bord », puis les menus principaux en accordéon (un seul ouvert, au départ
 *   celui de la page affichée) ; un menu fermé porte le total de ses éléments à traiter.
 * - Réduit (72 px) : logo et icônes seules, infobulles, totaux en pastille ; le panneau des sous-menus s'ouvre au
 *   survol et au focus (planches `BO-PC-*`, SPEC 030).
 * - L'état réduit est gardé dans le navigateur (`SidebarState`) ; la coque lit le même état pour sa colonne.
 */
@Component({
  selector: 'bo-sidebar',
  imports: [RouterLink, RouterLinkActive, UiBadge, UiIcon],
  host: {
    class: 'hidden lg:block',
    '(document:click)': 'closeFlyoutOutside($event)',
    '(document:keydown.escape)': 'dismissHover()',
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
            <div
              class="relative flex flex-col gap-0.5"
              (mouseenter)="openFlyout(group)"
              (mouseleave)="leaveFlyout($event)"
              (focusin)="openFlyout(group)"
              (focusout)="closeFlyoutOnBlur($event)"
            >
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
                  class="absolute start-full -top-1.5 z-40 flex w-[216px] flex-col gap-0.5 rounded-e-xl bg-navy py-1.5 pe-1.5 ps-3.5 shadow-xl"
                >
                  @for (entry of group.items; track entry.id) {
                    <a
                      [routerLink]="entry.route"
                      [fragment]="entry.fragment"
                      routerLinkActive="bg-white/10 font-semibold text-white"
                      ariaCurrentWhenActive="page"
                      [routerLinkActiveOptions]="{ exact: navigation.marksOnlyExact(entry) }"
                      class="flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 text-[14.5px] text-navy-text no-underline hover:bg-white/5 hover:text-white"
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

      <!-- Frise tissée et pied du menu (planches BO-PC). -->
      <svg
        aria-hidden="true"
        height="28"
        class="-mt-[18px] w-[round(down,100%,28px)] shrink-0 text-gold opacity-55"
      >
        <defs>
          <pattern id="bo-weave" width="28" height="28" patternUnits="userSpaceOnUse">
            <path
              d="M14 2 L26 14 L14 26 L2 14 Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
            />
            <path d="M14 10 L18 14 L14 18 L10 14 Z" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="28" fill="url(#bo-weave)" />
      </svg>

      <div
        class="flex flex-col gap-0.5 text-navy-text"
        [class]="state.collapsed() ? 'items-center' : 'px-2'"
      >
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          [class]="state.collapsed() ? iconButton : footRow"
          [attr.aria-label]="state.collapsed() ? 'Voir le site (nouvel onglet)' : null"
        >
          <ui-icon name="external" [size]="18" />
          @if (state.collapsed()) {
            <span aria-hidden="true" [class]="tip">Voir le site</span>
          } @else {
            <span>Voir le site<span class="sr-only"> (nouvel onglet)</span></span>
          }
        </a>

        @if (session.user(); as user) {
          <!-- Le nom accessible contient les initiales, seul texte visible du menu réduit (WCAG 2.5.3, SPEC 027). -->
          <a routerLink="/account" [class]="state.collapsed() ? iconButton : footRow + ' min-h-12'">
            <span
              class="flex size-8 shrink-0 items-center justify-center rounded-full bg-gold text-[13px] font-bold text-navy"
              >{{ user.initials }}</span
            >
            @if (state.collapsed()) {
              <span class="sr-only">, mon compte, {{ user.name }}</span>
              <span aria-hidden="true" [class]="tip">{{ user.name }}</span>
            } @else {
              <span class="flex min-w-0 grow flex-col leading-tight">
                <span class="truncate text-white">{{ user.name }}</span>
                <span class="truncate text-[13px]">{{ roleLabel(user.role) }}</span>
                <span class="sr-only">Mon compte</span>
              </span>
            }
          </a>
          <button
            type="button"
            [class]="state.collapsed() ? iconButton : footRow + ' w-full text-start'"
            [attr.aria-label]="state.collapsed() ? 'Se déconnecter' : null"
            (click)="session.logout()"
          >
            <ui-icon name="logout" [size]="18" />
            @if (state.collapsed()) {
              <span aria-hidden="true" [class]="tip">Se déconnecter</span>
            } @else {
              <span>Se déconnecter</span>
            }
          </button>
        }
      </div>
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
  protected readonly footRow = FOOT_ROW;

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
      // Le survol ou le focus l'a déjà ouvert : le clic (toucher) ne le referme pas.
      this.flyout.set(group.id);
    } else {
      this.openGroup.update((open) => (open === group.id ? null : group.id));
    }
  }

  /** Vrai le temps de rendre le focus après Échap, pour ne pas rouvrir le panneau qu'on ferme. */
  private restoring = false;

  protected openFlyout(group: NavEntryGroup): void {
    if (this.state.collapsed() && !this.restoring) {
      this.flyout.set(group.id);
    }
  }

  /** La souris s'en va : le panneau reste tant que le clavier est dedans. */
  protected leaveFlyout(event: MouseEvent): void {
    const container = event.currentTarget as HTMLElement;
    if (!container.contains(container.ownerDocument.activeElement)) {
      this.flyout.set(null);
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
    return `${group.title}, ${group.total} à traiter`;
  }

  /** Échap, focus hors du menu : ferme ce que le survol a ouvert, sans déplacer le focus (WCAG 1.4.13). */
  protected dismissHover(): void {
    if (this.state.collapsed()) {
      this.tipsHidden.set(true);
      this.flyout.set(null);
    }
  }

  /** Échap ferme le panneau flottant et rend le focus à son icône. */
  protected closeFlyout(restoreFocus: boolean): void {
    const open = this.flyout();
    if (open === null) {
      return;
    }
    this.flyout.set(null);
    if (restoreFocus) {
      this.restoring = true;
      this.host.nativeElement.querySelector<HTMLElement>(`#menu-button-${open}`)?.focus();
      this.restoring = false;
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
