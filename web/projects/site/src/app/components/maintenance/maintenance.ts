import { Component, inject, input, RESPONSE_INIT } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

/**
 * Page « Site en maintenance » (SPEC 008, FR-014) : servie quand l'API est injoignable et qu'aucune version précédente
 * n'est en mémoire. Le serveur répond 503 avec `Retry-After` et sans cache ; le lien WhatsApp n'apparaît que si le
 * téléphone est connu (mémoire du serveur).
 */
@Component({
  selector: 'cjd-maintenance',
  imports: [TranslocoDirective],
  template: `
    <main *transloco="let t" id="main" class="mx-auto max-w-xl px-5 py-24 text-center">
      <h1 class="text-3xl font-extrabold text-navy ltr:font-heading">
        {{ t('maintenance.title') }}
      </h1>
      <p class="mt-4 text-gray">{{ t('maintenance.text') }}</p>
      @if (whatsapp(); as href) {
        <p class="mt-8">
          <a
            [href]="href"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex min-h-11 items-center rounded-xl bg-navy px-6 font-bold text-white"
            >{{ t('maintenance.whatsapp') }}</a
          >
        </p>
      }
    </main>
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
