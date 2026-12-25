import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { SiteFooter } from '../components/site-footer/site-footer';
import { SiteHeader } from '../components/site-header/site-header';
import { Language } from '../language';
import { formatMoment, formatNewsDate } from '../news/format-date';
import { footerSections, navSections } from '../pages/home/nav-sections';
import { SeoService } from '../seo/seo.service';
import { PublicSettings, SETTINGS_EMPTY, valueOf } from '../settings/settings.models';
import { isolateYears } from '../shared/isolate-years';
import { CardStatus, STATUS_KEYS, VerifyOutcome, normalizeCode } from './verify-card.models';
import { VerifyCardService } from './verify-card.service';

const ICONS: Record<CardStatus | 'limited' | 'unavailable', string> = {
  VALID: 'M5 12l5 5L20 7',
  EXPIRED: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  REVOKED: 'M6 6l12 12M18 6L6 18',
  REPLACED: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5',
  NOT_FOUND: 'M12 3l9 16H3zM12 10v4M12 17h.01',
  limited: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  unavailable: 'M12 3l9 16H3zM12 10v4M12 17h.01',
};

const TONES: Record<CardStatus | 'limited' | 'unavailable', string> = {
  VALID: 'bg-success-bg text-success',
  EXPIRED: 'bg-warning-bg text-warning',
  REVOKED: 'bg-error-bg text-error',
  REPLACED: 'bg-warning-bg text-warning',
  NOT_FOUND: 'bg-neutral-bg text-neutral',
  limited: 'bg-warning-bg text-warning',
  unavailable: 'bg-neutral-bg text-neutral',
};

/**
 * Page publique « Vérification de carte de membre » (`/:lang/verifier/:code`, SPEC 021 US3) : statut de la carte,
 * détails imprimés seulement si elle est valide, formulaire pour un autre code. Jamais indexée ni mise en cache.
 * Planches Site-Verification (mobile) et Site-Verification-Desktop, FR et AR.
 */
@Component({
  selector: 'cjd-verify-card-page',
  imports: [TranslocoDirective, ReactiveFormsModule, SiteHeader, SiteFooter],
  template: `
    <ng-container *transloco="let t; prefix: 'verifyCard'">
      <span id="top"></span>
      <cjd-site-header
        [lang]="lang()"
        [sections]="sections"
        [logo]="logo()"
        [home]="home()"
        [otherPath]="otherPath()"
      />
      <main
        id="main"
        tabindex="-1"
        class="mx-auto flex max-w-300 flex-col gap-5 px-4 pt-6 pb-10 outline-none lg:grid lg:grid-cols-[minmax(0,1fr)_26.25rem] lg:items-start lg:gap-12 lg:px-0 lg:pt-14 lg:pb-16"
      >
        <div class="flex flex-col gap-5">
          <div class="flex flex-col gap-1.5 lg:gap-2">
            <span
              class="text-[0.8125rem] font-semibold tracking-[0.08em] text-blue uppercase lg:text-sm"
            >
              {{ t('eyebrow') }}
            </span>
            <h1
              class="sr-only font-heading text-[2.75rem] leading-[1.06] font-extrabold text-navy lg:not-sr-only"
            >
              {{ t('title') }}
            </h1>
            @if (outcome(); as shown) {
              <span id="verified-code" class="text-[0.9375rem] text-ink tabular-nums lg:text-base">
                <span class="lg:hidden">{{ t('code') }}</span>
                <span class="hidden lg:inline">{{ t('codeVerified') }}</span
                >&ngsp;
                <strong dir="ltr" class="font-semibold tracking-[0.06em]">{{ shown.code }}</strong>
              </span>
            }
          </div>

          <div role="status" aria-live="polite" class="contents">
            @if (outcome(); as shown) {
              <div
                #status
                id="verify-status"
                tabindex="-1"
                [attr.data-status]="statusId()"
                [class]="tone()"
              >
                <svg
                  aria-hidden="true"
                  class="size-6.5 shrink-0 lg:size-7.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path [attr.d]="icon()" />
                </svg>
                <span class="flex flex-col gap-1">
                  <span
                    class="font-heading text-[1.75rem] leading-[1.1] font-extrabold lg:text-[2rem]"
                  >
                    {{ t('status.' + statusKey() + '.title') }}
                  </span>
                  <span
                    [attr.lang]="otherLang()"
                    [attr.dir]="otherLang() === 'ar' ? 'rtl' : 'ltr'"
                    class="text-[0.9375rem] font-medium"
                    [class.self-start]="lang() === 'ar'"
                  >
                    {{ t('status.' + statusKey() + '.other') }}
                  </span>
                  <span class="mt-1 text-[0.96875rem] leading-normal">
                    @if (card(); as valid) {
                      {{ t('status.valid.text', { name: valid.printedName, year: fiscalYear() }) }}
                    } @else {
                      {{ t('status.' + statusKey() + '.text') }}
                    }
                  </span>
                </span>
              </div>
            }
          </div>

          @if (card(); as valid) {
            <div
              id="verify-card"
              class="flex items-center gap-4.5 rounded-[1.25rem] border border-line bg-white p-4.5"
            >
              @if (valid.hasPhoto) {
                <img
                  [src]="photoUrl()"
                  [alt]="t('photoAlt', { name: valid.printedName })"
                  width="150"
                  height="186"
                  class="h-34.5 w-28 shrink-0 rounded-[0.875rem] object-cover lg:h-46.5 lg:w-37.5"
                />
              }
              <dl class="m-0 flex min-w-0 flex-col gap-2.5">
                <div>
                  <dt class="text-[0.8125rem] text-gray">{{ t('name') }}</dt>
                  <dd
                    class="m-0 font-heading text-[1.375rem] leading-[1.15] font-extrabold break-words"
                  >
                    {{ valid.printedName }}
                  </dd>
                </div>
                <div>
                  <dt class="text-[0.8125rem] text-gray">{{ t('number') }}</dt>
                  <dd class="m-0 font-semibold tabular-nums">
                    <bdi dir="ltr">{{ valid.memberNumber }}</bdi>
                  </dd>
                </div>
                @if (valid.category) {
                  <div>
                    <dt class="text-[0.8125rem] text-gray">{{ t('category') }}</dt>
                    <dd class="m-0 font-semibold">{{ t('categories.' + valid.category) }}</dd>
                  </div>
                }
                <div>
                  <dt class="text-[0.8125rem] text-gray">{{ t('validUntil') }}</dt>
                  <dd class="m-0 font-semibold">{{ longDate(valid.validUntil) }}</dd>
                </div>
              </dl>
            </div>
            <p class="m-0 flex gap-2.5 text-[0.90625rem] leading-normal text-ink">
              <svg
                aria-hidden="true"
                class="size-4.5 shrink-0 text-blue"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
              </svg>
              <span>{{ t('compare', { date: t('dateTime', checkedAt()) }) }}</span>
            </p>
          }
        </div>

        <aside class="flex flex-col gap-5">
          <div class="border-t border-line pt-2 lg:rounded-[1.25rem] lg:border lg:bg-white lg:p-6">
            <form
              id="verify-form"
              class="flex flex-col gap-2.5"
              (submit)="submit($event)"
              novalidate
            >
              <label id="verify-label" for="verify-code" class="text-[0.9375rem] font-semibold">
                {{ outcome() ? t('another') : t('enter') }}
              </label>
              <div class="flex gap-2">
                <input
                  #field
                  id="verify-code"
                  [formControl]="input"
                  placeholder="XXXX-XXXX-XXXX"
                  dir="ltr"
                  autocomplete="off"
                  autocapitalize="characters"
                  spellcheck="false"
                  maxlength="32"
                  [attr.aria-invalid]="empty() ? 'true' : null"
                  [attr.aria-describedby]="empty() ? 'verify-hint verify-error' : 'verify-hint'"
                  class="h-13 min-w-0 grow rounded-xl border-[1.5px] border-field bg-white px-3.5 text-[1.0625rem] tracking-[0.08em] text-ink"
                />
                <button type="submit" class="h-13 rounded-xl bg-navy px-5 font-semibold text-white">
                  {{ t('submit') }}
                </button>
              </div>
              @if (empty()) {
                <span id="verify-error" class="text-sm text-error">{{ t('required') }}</span>
              }
              <span id="verify-hint" class="text-[0.8125rem] text-gray">{{ t('hint') }}</span>
            </form>
          </div>
          <div class="hidden flex-col gap-3 rounded-[1.25rem] bg-navy p-6 text-white lg:flex">
            <h2 class="m-0 font-heading text-[1.3125rem] font-extrabold">{{ t('howTo.title') }}</h2>
            <ol
              class="m-0 flex list-decimal flex-col gap-2 ps-5 text-[0.96875rem] leading-normal text-navy-text"
            >
              <li>{{ t('howTo.scan') }}</li>
              <li>{{ t('howTo.type') }}</li>
              <li>{{ t('howTo.compare') }}</li>
            </ol>
            <a [href]="home() + '#contact'" class="font-semibold text-gold">{{
              t('howTo.contact')
            }}</a>
          </div>
          <p class="m-0 text-[0.90625rem] leading-normal text-gray lg:hidden">
            {{ t('question') }}
            <a [href]="home() + '#contact'" class="font-medium text-blue">{{ t('contact') }}</a
            >.
            {{ t('privacyShort') }}
          </p>
          <p class="m-0 hidden text-[0.8125rem] leading-normal text-gray lg:block">
            {{ t('privacy') }}
          </p>
        </aside>
      </main>
      <cjd-site-footer
        [settings]="settings()"
        [sections]="footer"
        [home]="home()"
        [whatsappMessage]="whatsapp()"
      />
    </ng-container>
  `,
})
export class VerifyCardPage {
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);
  private readonly transloco = inject(TranslocoService);
  private readonly service = inject(VerifyCardService);

  readonly lang = input.required<Language>();
  /** Code tel qu'il figure dans l'adresse (paramètre de route). */
  readonly code = input<string | null>(null);
  /** Lié depuis le résolveur : `null` sans code dans l'adresse. */
  readonly verification = input<VerifyOutcome | null>(null);
  readonly settings = input<PublicSettings>(SETTINGS_EMPTY);

  protected readonly sections = navSections(false);
  protected readonly footer = footerSections();
  protected readonly home = computed(() => `/${this.lang()}`);
  protected readonly logo = computed(() => valueOf(this.settings(), 'logo'));
  protected readonly otherLang = computed(() => (this.lang() === 'fr' ? 'ar' : 'fr'));
  protected readonly otherPath = computed(() => {
    const code = this.code();
    return code ? `/verifier/${normalizeCode(code)}` : '/verifier';
  });

  protected readonly whatsapp = computed(() =>
    this.transloco.translate('contact.whatsappMessage', {}, this.lang()),
  );

  protected readonly input = new FormControl('', { nonNullable: true });

  protected readonly outcome = computed(() => this.verification());
  protected readonly statusId = computed(() => {
    const outcome = this.outcome();
    if (!outcome) {
      return null;
    }
    return outcome.kind === 'result' ? outcome.verification.status : outcome.kind;
  });
  protected readonly statusKey = computed(() => {
    const id = this.statusId();
    return !id ? '' : id === 'limited' || id === 'unavailable' ? id : STATUS_KEYS[id];
  });
  protected readonly tone = computed(() => {
    const id = this.statusId();
    return id ? `flex items-start gap-3.5 outline-none rounded-[1.125rem] p-4.5 ${TONES[id]}` : '';
  });
  protected readonly icon = computed(() => {
    const id = this.statusId();
    return id ? ICONS[id] : '';
  });
  protected readonly card = computed(() => {
    const outcome = this.outcome();
    return outcome?.kind === 'result' && outcome.verification.status === 'VALID'
      ? outcome.verification.card
      : null;
  });
  protected readonly photoUrl = computed(() => this.service.photoUrl(this.code() ?? ''));
  /** Exercice de la carte valide : du 1er septembre au 31 août (date de fin connue). */
  protected readonly fiscalYear = computed(() => {
    const end = Number(this.card()?.validUntil.slice(0, 4));
    return end ? isolateYears(`${end - 1}-${end}`, this.lang()) : '';
  });
  /** Moment de la vérification, à l'heure de Nouakchott. */
  protected readonly checkedAt = computed(() =>
    formatMoment(this.verification()?.checkedAt ?? new Date(0).toISOString(), this.lang()),
  );
  protected readonly empty = signal(false);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly status = viewChild<ElementRef<HTMLElement>>('status');
  private readonly injector = inject(Injector);

  constructor() {
    effect(() => {
      this.seo.applyPrivate(
        this.lang(),
        this.transloco.translate('verifyCard.pageTitle', {}, this.lang()),
      );
    });
  }

  protected longDate(iso: string): string {
    return formatNewsDate(iso, this.lang());
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const code = normalizeCode(this.input.value);
    if (!code) {
      this.empty.set(true);
      this.field().nativeElement.focus();
      return;
    }
    this.empty.set(false);
    this.input.setValue('');
    void this.router.navigate(['/', this.lang(), 'verifier', code]).then(() =>
      // Résultat d'une nouvelle saisie : le focus va sur le statut, lu par les lecteurs d'écran.
      afterNextRender(() => this.status()?.nativeElement.focus(), { injector: this.injector }),
    );
  }
}
