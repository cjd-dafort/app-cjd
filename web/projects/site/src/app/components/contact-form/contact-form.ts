import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Language } from '../../language';
import { ContactFormService, PROFILES, Profile } from './contact-form.service';
import { FieldName, TEXT_MAX, errorOf, lengthOf } from './contact-validation';

type State = 'idle' | 'sending' | 'sent' | 'failed';

const ORDER: FieldName[] = ['name', 'contact', 'text'];
const FIELD_CLASSES =
  'min-h-[50px] w-full rounded-field border-[1.5px] bg-white px-3 text-base text-ink lg:min-h-[52px]';

/**
 * Formulaire de contact (SPEC 009, US1) : nom, e-mail ou téléphone, « Vous êtes », message. Erreur sous le champ avec
 * focus sur le premier champ fautif ; « Envoi… » puis « Merci » ; en cas d'échec le texte est conservé. Sans JavaScript,
 * le formulaire part en envoi classique vers l'API, qui répond par une redirection `?contact=sent|error` lue ici (R-01).
 * Anti-spam sans CAPTCHA : champ piège `website` invisible, hors tabulation et muet pour les lecteurs d'écran. Aucun
 * cookie ; aucun texte codé en dur (dictionnaires FR et AR).
 */
@Component({
  selector: 'cjd-contact-form',
  imports: [ReactiveFormsModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (state() === 'sent') {
        <div
          role="status"
          class="flex flex-col items-start gap-3 rounded-card bg-white px-5 py-7 lg:gap-3.5 lg:rounded-3xl lg:px-8 lg:py-10"
          data-testid="contact-thanks"
        >
          <span
            aria-hidden="true"
            class="flex size-12 items-center justify-center rounded-full bg-gold text-navy lg:size-14"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M5 12.5l4.5 4.5L19 7.5"></path>
            </svg>
          </span>
          <h3
            #thanks
            tabindex="-1"
            class="text-xl font-bold text-ink lg:text-[26px] ltr:font-heading ltr:font-extrabold"
          >
            {{ t('contactForm.sent.title') }}
          </h3>
          <p class="leading-relaxed text-gray">{{ t('contactForm.sent.text') }}</p>
          <button
            type="button"
            class="min-h-11 cursor-pointer font-semibold text-blue underline underline-offset-4"
            (click)="another()"
          >
            {{ t('contactForm.sent.another') }}
          </button>
        </div>
      } @else {
        <form
          method="post"
          action="/api/public/messages"
          aria-labelledby="contact-form-title"
          novalidate
          [formGroup]="form"
          (submit)="submit($event)"
          [attr.aria-busy]="state() === 'sending' ? 'true' : null"
          class="flex flex-col gap-4 rounded-card bg-white p-4 lg:gap-[18px] lg:rounded-3xl lg:p-8"
        >
          <div class="flex flex-col gap-1">
            <h3
              id="contact-form-title"
              class="text-xl font-bold text-ink lg:text-[26px] ltr:font-heading ltr:font-extrabold"
            >
              {{ t('contactForm.title') }}
            </h3>
            <p class="text-sm text-gray">{{ t('contactForm.allRequired') }}</p>
          </div>
          <input type="hidden" name="language" [value]="lang()" />

          <div class="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-3.5">
            <div class="flex flex-col gap-1.5">
              <label for="cf-name" class="text-[15px] font-medium text-ink">{{
                t('contactForm.name')
              }}</label>
              <input
                id="cf-name"
                name="name"
                type="text"
                autocomplete="name"
                aria-required="true"
                formControlName="name"
                (blur)="touch('name')"
                [placeholder]="t('contactForm.namePlaceholder')"
                [attr.aria-invalid]="invalid('name') ? 'true' : null"
                [attr.aria-describedby]="invalid('name') ? 'cf-name-error' : null"
                [class]="fieldClasses('name')"
              />
              @if (invalid('name'); as key) {
                <p id="cf-name-error" class="text-sm text-error">
                  {{ t('contactForm.errors.' + key) }}
                </p>
              }
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="cf-contact" class="text-[15px] font-medium text-ink">{{
                t('contactForm.contact')
              }}</label>
              <input
                id="cf-contact"
                name="contact"
                type="text"
                autocomplete="email"
                dir="auto"
                aria-required="true"
                formControlName="contact"
                (blur)="touch('contact')"
                [placeholder]="t('contactForm.contactPlaceholder')"
                [attr.aria-invalid]="invalid('contact') ? 'true' : null"
                [attr.aria-describedby]="invalid('contact') ? 'cf-contact-error' : null"
                [class]="fieldClasses('contact') + ' text-start'"
              />
              @if (invalid('contact'); as key) {
                <p id="cf-contact-error" class="text-sm text-error">
                  {{ t('contactForm.errors.' + key) }}
                </p>
              }
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="cf-profile" class="text-[15px] font-medium text-ink">{{
              t('contactForm.profile')
            }}</label>
            <select
              id="cf-profile"
              name="profile"
              formControlName="profile"
              class="min-h-[50px] rounded-field border-[1.5px] border-field bg-white px-3 text-base text-ink lg:min-h-[52px]"
            >
              @for (profile of profiles; track profile) {
                <option [value]="profile">{{ t('contactForm.profiles.' + profile) }}</option>
              }
            </select>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="cf-text" class="text-[15px] font-medium text-ink">{{
              t('contactForm.text')
            }}</label>
            <textarea
              id="cf-text"
              name="text"
              rows="5"
              aria-required="true"
              formControlName="text"
              (blur)="touch('text')"
              [placeholder]="t('contactForm.textPlaceholder')"
              [attr.aria-invalid]="invalid('text') ? 'true' : null"
              [attr.aria-describedby]="
                invalid('text') ? 'cf-text-error cf-text-counter' : 'cf-text-counter'
              "
              [class]="fieldClasses('text') + ' py-3 leading-relaxed'"
            ></textarea>
            <div class="flex items-start justify-between gap-3">
              @if (invalid('text'); as key) {
                <p id="cf-text-error" class="text-sm text-error">
                  {{ t('contactForm.errors.' + key) }}
                </p>
              } @else {
                <span></span>
              }
              <p
                id="cf-text-counter"
                class="shrink-0 text-sm tabular-nums"
                [class]="count() > max ? 'font-semibold text-error' : 'text-gray'"
                data-testid="contact-counter"
              >
                {{ t('contactForm.counter', { count: count(), max: max }) }}
              </p>
            </div>
          </div>

          <!-- Champ piège : invisible, hors tabulation, ignoré des lecteurs d'écran ; un humain ne le remplit jamais. -->
          <div aria-hidden="true" class="absolute size-0 overflow-hidden opacity-0">
            <input type="text" name="website" tabindex="-1" autocomplete="off" />
          </div>

          <p class="text-sm leading-relaxed text-gray" data-testid="contact-privacy">
            {{ t('contactForm.privacy') }}
          </p>

          @if (state() === 'failed') {
            <p
              role="alert"
              class="rounded-field bg-error-bg px-4 py-3 text-sm text-error"
              data-testid="contact-failed"
            >
              {{ t('contactForm.failed') }}
              @if (whatsapp(); as href) {
                <a
                  [href]="href"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="font-semibold underline"
                  >{{ t('contact.whatsapp') }}
                  <span class="sr-only">{{ t('contact.newTab') }}</span></a
                >
              }
            </p>
          }

          <button
            type="submit"
            [attr.aria-disabled]="state() === 'sending' ? 'true' : null"
            class="min-h-[54px] cursor-pointer rounded-field bg-navy px-9 text-base font-semibold text-white aria-disabled:cursor-wait aria-disabled:opacity-80 lg:min-h-14 lg:self-start lg:text-[17px]"
          >
            {{ state() === 'sending' ? t('contactForm.sending') : t('contactForm.send') }}
          </button>
        </form>
      }
    </ng-container>
  `,
})
export class ContactForm {
  /** Langue de la page : enregistrée avec le message (FR ou AR). */
  readonly lang = input.required<Language>();
  /** Lien WhatsApp du téléphone principal, proposé quand l'envoi échoue ; absent sans téléphone. */
  readonly whatsapp = input<string | null>(null);

  private readonly service = inject(ContactFormService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly profiles = PROFILES;
  protected readonly max = TEXT_MAX;
  protected readonly thanks = viewChild<ElementRef<HTMLElement>>('thanks');

  protected readonly state = signal<State>(this.initialState());
  private readonly submitted = signal(false);
  /** Champs refusés par l'API (422) : l'erreur disparaît dès que l'on retouche le formulaire. */
  private readonly serverFields = signal<string[]>([]);
  private readonly touched = signal<Set<FieldName>>(new Set());
  private readonly values = signal({ name: '', contact: '', text: '' });

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    contact: new FormControl('', { nonNullable: true }),
    profile: new FormControl<Profile>('PARENT_OR_STUDENT', { nonNullable: true }),
    text: new FormControl('', { nonNullable: true }),
  });
  protected readonly count = computed(() => lengthOf(this.values().text));

  constructor() {
    this.form.valueChanges.subscribe((value) => {
      this.values.set({
        name: value.name ?? '',
        contact: value.contact ?? '',
        text: value.text ?? '',
      });
      this.serverFields.set([]);
    });
  }

  /** Un champ quitté devient « touché » : son erreur apparaît sans attendre l'envoi. */
  protected touch(field: FieldName): void {
    this.touched.update((set) => new Set(set).add(field));
  }

  /** Clé d'erreur d'un champ (sous `contactForm.errors`), visible après l'avoir quitté ou après un envoi. */
  protected invalid(field: FieldName): string | null {
    if (this.serverFields().includes(field)) {
      return 'invalid';
    }
    if (!this.submitted() && !this.touched().has(field)) {
      return null;
    }
    return errorOf(field, this.values()[field]);
  }

  protected fieldClasses(field: FieldName): string {
    return `${FIELD_CLASSES} ${this.invalid(field) ? 'border-error' : 'border-field'}`;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.state() === 'sending') {
      return;
    }
    this.submitted.set(true);
    const first = ORDER.find((field) => errorOf(field, this.values()[field]));
    if (first) {
      this.focus(first);
      return;
    }
    this.state.set('sending');
    const value = this.form.getRawValue();
    this.service.send({ ...value, language: this.lang() }).subscribe((result) => {
      if (result.kind === 'sent') {
        this.form.reset({ profile: 'PARENT_OR_STUDENT' });
        this.submitted.set(false);
        this.touched.set(new Set());
        this.state.set('sent');
        afterNextRender(() => this.thanks()?.nativeElement.focus(), { injector: this.injector });
      } else if (result.kind === 'invalid') {
        this.state.set('idle');
        this.serverFields.set(result.fields);
        const field = ORDER.find((name) => result.fields.includes(name));
        if (field) {
          this.focus(field);
        }
      } else {
        this.state.set('failed'); // le texte saisi reste dans le formulaire
      }
    });
  }

  protected another(): void {
    this.state.set('idle');
  }

  private focus(field: FieldName): void {
    this.host.nativeElement
      .querySelector<HTMLElement>(`#cf-${field}`)
      ?.focus({ preventScroll: false });
  }

  /** Après un envoi classique (sans JavaScript), l'API redirige vers `?contact=sent` ou `?contact=error`. */
  private initialState(): State {
    const outcome = inject(ActivatedRoute, { optional: true })?.snapshot.queryParamMap.get(
      'contact',
    );
    return outcome === 'sent' ? 'sent' : outcome === 'error' ? 'failed' : 'idle';
  }
}
