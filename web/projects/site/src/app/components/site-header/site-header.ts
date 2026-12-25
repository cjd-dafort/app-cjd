import {
  Component,
  ElementRef,
  HostListener,
  afterNextRender,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { Language } from '../../language';
import { NavSection } from '../../pages/home/nav-sections';
import { AnchorLink } from '../../shared/anchor-link';
import { LanguageSwitch } from '../language-switch/language-switch';

/**
 * En-tête du site (FR-002, FR-009, maquettes `Main`, `Desktop`, `Mobile-AR`, `Desktop-AR`) : lien d'évitement, logo et
 * nom, navigation, sélecteur de langue et « Faire un don ». Sous 1024 px, la navigation s'ouvre dans un menu (bouton
 * avec état déplié, fermeture par Échap, au choix d'un lien et au clic extérieur, focus rendu au bouton) ; au-delà, la
 * barre est toujours visible. Aucune propriété physique : le même gabarit sert le français et l'arabe.
 *
 * Sans JavaScript (SPEC 027), le bouton serait inerte : la variante `noscript:` (`@media (scripting: none)`) le masque et
 * place les liens dans le flux, sous le nom ; l'en-tête, alors plus haut, ne reste pas collé. Pas de `<noscript>` dans
 * `index.html` : le rendu serveur en échappe le contenu, qui s'affichait en texte.
 */
@Component({
  selector: 'cjd-site-header',
  imports: [TranslocoDirective, LanguageSwitch, AnchorLink],
  template: `
    <header
      *transloco="let t"
      class="group/header sticky top-[var(--cjd-preview-offset,0px)] z-30 bg-navy text-white max-lg:noscript:static"
    >
      <a
        cjdAnchor="main"
        class="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-[calc(var(--cjd-preview-offset,0px)+0.5rem)] focus:z-[60] focus:rounded-lg focus:bg-gold focus:px-4 focus:py-3 focus:font-bold focus:text-navy"
        >{{ t('nav.skipToContent') }}</a
      >
      <div
        class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 max-lg:noscript:h-auto max-lg:noscript:flex-wrap max-lg:noscript:py-3 lg:px-8"
      >
        <a
          cjdAnchor="top"
          [anchorPage]="home()"
          class="flex min-h-11 items-center gap-3"
          (click)="close()"
        >
          @if (logo(); as src) {
            <img
              [src]="src"
              alt=""
              width="40"
              height="40"
              class="size-10 rounded-lg object-contain"
            />
          }
          <span class="flex flex-col leading-tight">
            <!-- Sens isolé : sinon, le point final passe devant le sigle dans une page en arabe. -->
            <span class="font-heading text-lg font-extrabold"
              ><bdi dir="ltr">{{ t('nav.brand') }}</bdi></span
            >
            <span class="text-xs text-white/80">{{ t('nav.tagline') }}</span>
          </span>
          <span class="sr-only"> — {{ t('nav.home') }}</span>
        </a>

        <nav
          id="site-menu"
          [attr.aria-label]="t('nav.main')"
          class="absolute inset-x-0 top-16 flex-col gap-1 max-lg:group-has-[details[open]]/header:flex bg-navy px-4 pt-2 pb-5 shadow-lg max-lg:noscript:static max-lg:noscript:flex max-lg:noscript:basis-full max-lg:noscript:flex-row max-lg:noscript:flex-wrap max-lg:noscript:p-0 max-lg:noscript:shadow-none lg:static lg:flex lg:flex-row lg:items-center lg:gap-1 lg:bg-transparent lg:p-0 lg:shadow-none"
          [class.hidden]="!open()"
          [class.flex]="open()"
        >
          @for (section of sections(); track section.id) {
            <a
              [cjdAnchor]="section.id"
              [anchorPage]="home()"
              class="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-white hover:bg-white/10"
              (click)="close()"
              >{{ t(section.labelKey) }}</a
            >
          }
          <a
            cjdAnchor="donation"
            [anchorPage]="home()"
            class="mt-2 inline-flex min-h-11 items-center justify-center rounded-xl bg-gold px-5 font-bold text-navy max-lg:noscript:mt-0 lg:hidden"
            (click)="close()"
            >{{ t('nav.donation') }}</a
          >
        </nav>

        <div class="flex items-center gap-2">
          <a
            cjdAnchor="donation"
            [anchorPage]="home()"
            class="hidden min-h-11 items-center rounded-xl bg-gold px-5 font-bold text-navy lg:inline-flex"
            >{{ t('nav.donation') }}</a
          >
          <cjd-language-switch [lang]="lang()" [path]="otherPath()" />
          <!-- Élément dépliant natif : il s'ouvre avant que la page soit prête, sans script (SPEC 029). -->
          <!-- « block » et non « inline-flex » : VoiceOver tait l'état d'un résumé en ligne (WebKit 230408). -->
          <details #toggle class="lg:hidden noscript:hidden" (toggle)="onToggle()">
            <summary
              class="block size-11 cursor-pointer list-none rounded-lg border border-white/60 [&::-webkit-details-marker]:hidden"
              aria-controls="site-menu"
              [attr.aria-label]="open() ? t('nav.menuClose') : t('nav.menu')"
            >
              <span class="flex size-full items-center justify-center"
                ><svg
                  aria-hidden="true"
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                >
                  @if (open()) {
                    <path d="M6 6l12 12M18 6L6 18" />
                  } @else {
                    <path d="M4 7h16M4 12h16M4 17h16" />
                  }</svg
              ></span>
            </summary>
          </details>
        </div>
      </div>
    </header>
  `,
})
export class SiteHeader {
  readonly lang = input.required<Language>();
  readonly sections = input.required<NavSection[]>();
  /** URL du logo (paramètres) ; sans logo, seul le nom s'affiche. */
  readonly logo = input<string | null>(null);
  /** Page d'accueil des ancres : vide sur l'accueil, `/fr` ailleurs (page d'une actualité, SPEC 010). */
  readonly home = input('');
  /** Chemin de la même page dans l'autre langue (`/actualites/<slug>`), vide pour l'accueil. */
  readonly otherPath = input('');

  /** Copie de l'état du `<details>`, qui fait foi : le navigateur a pu l'ouvrir avant le démarrage du composant. */
  protected readonly open = signal(false);
  private readonly toggle = viewChild<ElementRef<HTMLDetailsElement>>('toggle');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterNextRender(() => {
      const details = this.toggle()?.nativeElement;
      if (details?.open) {
        this.open.set(true);
        // Ouvert avant le démarrage : même suite que `onToggle`, sauf si le focus est déjà ailleurs.
        if (details.contains(document.activeElement)) {
          this.focusFirstLink();
        }
      }
    });
  }

  protected close(): void {
    const details = this.toggle()?.nativeElement;
    if (details) {
      details.open = false;
    }
    this.open.set(false);
  }

  /**
   * Le menu vient de s'ouvrir ou de se fermer. À l'ouverture, le focus passe au premier lien : le menu est avant le
   * bouton dans le DOM, sans cela Tab quitterait le menu au lieu d'y entrer (WCAG 2.4.3).
   */
  protected onToggle(): void {
    const opened = this.toggle()?.nativeElement.open ?? false;
    const opening = opened && !this.open();
    this.open.set(opened);
    if (opening) {
      this.focusFirstLink();
    }
  }

  private focusFirstLink(): void {
    setTimeout(() => {
      // Refermé entre-temps (Échap) : le focus est déjà revenu au bouton.
      if (this.open()) {
        this.host.nativeElement.querySelector<HTMLAnchorElement>('#site-menu a')?.focus();
      }
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.open()) {
      this.close();
      this.toggle()?.nativeElement.querySelector('summary')?.focus();
    }
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }
}
