import { Component, inject, input, RESPONSE_INIT } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

/**
 * Page « Site en maintenance » (SPEC 008, FR-014 ; SPEC 008.2, planches Site-Maintenance et Site-Maintenance-Desktop) :
 * rendue quand l'API est injoignable et qu'aucune version précédente n'est en mémoire. Français et arabe sur la même
 * page, quelle que soit la langue demandée. Le serveur répond 503 avec `Retry-After` et sans cache ; derrière Caddy,
 * la page statique (`web/maintenance/`) la remplace. Sans téléphone connu, le repère `[À CONFIRMER]` tient lieu de
 * bouton.
 */
@Component({
  selector: 'cjd-maintenance',
  imports: [TranslocoDirective],
  host: { class: 'flex min-h-dvh flex-col bg-sand' },
  template: `
    <ng-container *transloco="let fr; lang: 'fr'">
      <ng-container *transloco="let ar; lang: 'ar'">
        <header
          lang="fr"
          dir="ltr"
          class="flex min-h-16 items-center bg-navy px-4 lg:min-h-18 lg:px-10"
        >
          <a href="/" class="inline-flex min-h-11 items-center gap-2.5 leading-tight">
            <img
              src="/logo-club.png"
              alt=""
              width="44"
              height="44"
              class="size-11 rounded-full bg-white"
            />
            <span class="flex flex-col">
              <span class="text-lg font-extrabold tracking-wide text-white">{{
                fr('nav.brand')
              }}</span>
              <span class="text-xs text-gold"
                >{{ fr('nav.tagline') }} ·
                <span lang="ar" dir="rtl">{{ ar('nav.tagline') }}</span></span
              >
            </span>
          </a>
        </header>
        <main
          id="main"
          lang="fr"
          dir="ltr"
          class="mx-auto flex w-full max-w-2xl grow flex-col items-center justify-center gap-4.5 px-5 py-8 text-center lg:p-10"
        >
          <span
            class="flex size-18 items-center justify-center rounded-full bg-gold-soft text-gold-ink"
          >
            <svg
              aria-hidden="true"
              width="34"
              height="34"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M12 3l9 16H3zM12 10v4M12 17h.01" />
            </svg>
          </span>
          <h1
            lang="fr"
            class="font-heading text-[1.625rem] font-extrabold text-navy lg:text-[2.125rem]"
          >
            {{ fr('maintenance.title') }}
          </h1>
          <p lang="fr" class="text-[1.0625rem] text-neutral">{{ fr('maintenance.message') }}</p>
          <h2 lang="ar" dir="rtl" class="mt-2 text-xl font-bold text-navy lg:text-[1.75rem]">
            {{ ar('maintenance.title') }}
          </h2>
          <p lang="ar" dir="rtl" class="text-[1.0625rem] leading-relaxed text-neutral">
            {{ ar('maintenance.message') }}
          </p>
          @if (whatsapp(); as href) {
            <a
              [href]="href"
              rel="noopener noreferrer"
              class="inline-flex min-h-13 items-center gap-2 rounded-xl bg-success px-6 font-semibold text-white"
              >{{ fr('maintenance.whatsapp') }} ·
              <span lang="ar" dir="rtl">{{ ar('maintenance.whatsapp') }}</span></a
            >
          } @else {
            <p class="text-neutral">
              {{ fr('maintenance.whatsapp') }} ·
              <span lang="ar" dir="rtl">{{ ar('maintenance.whatsapp') }}</span> :
              {{ fr('maintenance.placeholder') }} ·
              <span lang="ar" dir="rtl">{{ ar('maintenance.placeholder') }}</span>
            </p>
          }
        </main>
      </ng-container>
    </ng-container>
  `,
})
export class Maintenance {
  /** Lien WhatsApp connu, ou `null`. */
  readonly whatsapp = input<string | null>(null);

  constructor() {
    // Côté serveur : vrai code HTTP 503 (le référencement ne retient pas une page de panne).
    const response = inject(RESPONSE_INIT, { optional: true });
    if (response) {
      response.status = 503;
      const headers = new Headers(response.headers);
      headers.set('Retry-After', '60');
      headers.set('Cache-Control', 'no-store');
      response.headers = headers;
    }
  }
}
