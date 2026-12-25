import { Component, computed, effect, inject, input, RESPONSE_INIT } from '@angular/core';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LanguageService, otherLanguage } from '../../language';
import { SeoService } from '../../seo/seo.service';
import { PublicSettings, SETTINGS_EMPTY, valueOf } from '../../settings/settings.models';

/**
 * Page introuvable (SPEC 010.1 ; planches `Site-404`, `Site-404-Desktop`) : en-tête réduit, « 404 », explication dans la
 * langue de l'adresse avec une ligne dans l'autre, et deux sorties. Route `**`, actualité hors ligne et synthèse de
 * transparence absente : toujours un vrai code 404, jamais indexée.
 */
@Component({
  selector: 'cjd-not-found',
  imports: [TranslocoDirective],
  template: `
    <div *transloco="let t" class="flex min-h-svh flex-col">
      <header class="flex h-16 items-center bg-navy px-4 text-white lg:h-18 lg:px-10">
        <a [href]="home()" class="flex min-h-11 items-center gap-2.5">
          @if (logo(); as src) {
            <img
              [src]="src"
              alt=""
              width="44"
              height="44"
              class="size-11 rounded-full bg-white object-contain"
            />
          }
          <span class="flex flex-col leading-tight">
            <!-- Sens isolé dans un bloc aligné sur la page : posé sur le bloc, il calerait le sigle à gauche en arabe. -->
            <span class="font-heading text-lg font-extrabold tracking-wide"
              ><bdi dir="ltr">{{ t('nav.brand') }}</bdi></span
            >
            <span class="text-xs text-gold">
              {{ t('nav.tagline') }} ·
              <span [attr.lang]="other()">{{ t('notFound.otherTagline') }}</span>
            </span>
          </span>
          <span class="sr-only"> — {{ t('nav.home') }}</span>
        </a>
      </header>
      <main id="main" class="flex grow items-center justify-center px-5 py-8 lg:p-10">
        <div class="flex w-full max-w-[640px] flex-col items-center gap-4.5 text-center">
          <!-- Planche : or. Sur sable il ne fait que 1,6:1 (WCAG 1.4.3 demande 3:1) : or foncé, comme « muted ». -->
          <span
            class="font-heading text-[72px] leading-none font-extrabold text-gold-ink tabular-nums lg:text-[96px]"
            >404</span
          >
          <h1
            class="text-[26px] leading-tight font-bold text-navy lg:text-[34px] ltr:font-extrabold"
          >
            {{ t('notFound.title') }}
          </h1>
          <p class="text-[17px] leading-[1.55] text-neutral">{{ t('notFound.text') }}</p>
          <p
            class="text-[17px] leading-[1.7] text-neutral"
            [attr.lang]="other()"
            [attr.dir]="other() === 'ar' ? 'rtl' : 'ltr'"
          >
            {{ t('notFound.otherText') }}
          </p>
          <div class="flex flex-wrap justify-center gap-2.5">
            <a
              [href]="home() + '#news'"
              class="inline-flex min-h-13 items-center justify-center rounded-xl border-[1.5px] border-navy bg-navy px-5.5 text-[15px] font-semibold text-white"
              >{{ t('notFound.news') }}</a
            >
            <a
              [href]="home()"
              class="inline-flex min-h-13 items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-5.5 text-[15px] font-medium text-navy"
              >{{ t('notFound.home') }}</a
            >
          </div>
        </div>
      </main>
    </div>
  `,
})
export class NotFound {
  /** Lié par le résolveur de la route `**`, ou passé par la page hôte. */
  readonly settings = input<PublicSettings>(SETTINGS_EMPTY);

  private readonly language = inject(LanguageService).current;
  protected readonly other = computed(() => otherLanguage(this.language()));
  protected readonly home = computed(() => `/${this.language()}`);
  protected readonly logo = computed(() => valueOf(this.settings(), 'logo'));

  constructor() {
    // Côté serveur : vrai code HTTP 404 (référencement).
    const response = inject(RESPONSE_INIT, { optional: true });
    if (response) response.status = 404;

    const seo = inject(SeoService);
    const transloco = inject(TranslocoService);
    effect(() => {
      const language = this.language();
      const text = (key: string) => transloco.translate(key, {}, language);
      seo.applyPrivate(language, `${text('notFound.title')} — ${text('nav.brand')}`);
    });
  }
}
