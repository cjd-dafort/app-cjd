import { Component, computed, inject, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { Language } from '../../language';
import { AboutDisplay } from '../../about/about.models';
import { Reveal } from '../../shared/reveal';
import { PublicSettings, displayOf, placeholderOf, valueOf } from '../../settings/settings.models';

/**
 * « Qui sommes-nous » (SPEC 008, US7, maquettes `Main`, `Desktop`, `Mobile-AR`, `Desktop-AR`) : titre, présentation,
 * vision, missions et fiche (création, siège, récépissé : paramètres ; zone d'action : ce bloc). Un titre, une
 * présentation ou une vision vide donne un repère ; une zone d'action vide ou une mission sans traduction est masquée,
 * jamais remplacée par l'autre langue (FR-010). Les textes sont affichés comme du texte brut. La région porte un nom fixe
 * (« Qui sommes-nous ? ») : son titre peut être un repère, et deux régions ne doivent pas porter le même nom.
 */
@Component({
  selector: 'cjd-about',
  imports: [TranslocoDirective, Reveal],
  template: `
    <section
      *transloco="let t"
      id="about"
      [attr.aria-label]="t('nav.about')"
      class="scroll-mt-16 bg-blue px-5 py-16 text-white lg:px-[120px] lg:py-24"
    >
      <div class="mx-auto flex max-w-6xl flex-col gap-8 lg:grid lg:grid-cols-2 lg:gap-16">
        <div cjdReveal class="flex flex-col gap-6">
          <h2
            id="about-title"
            class="text-[28px] leading-snug font-bold text-balance lg:text-[40px] lg:leading-tight ltr:font-heading ltr:font-extrabold"
          >
            {{ about().title ?? t('about.placeholder') }}
          </h2>
          <p class="text-[17px] leading-relaxed text-white/90 rtl:leading-loose">
            {{ about().presentation ?? t('about.placeholder') }}
          </p>
          <blockquote class="border-s-4 border-gold ps-4">
            <p class="text-lg leading-relaxed font-semibold">
              {{ about().vision ?? t('about.placeholder') }}
            </p>
            <footer class="mt-2 text-sm font-bold text-gold">{{ t('about.vision') }}</footer>
          </blockquote>
        </div>

        <div class="flex flex-col gap-8">
          @if (about().missions.length > 0) {
            <div cjdReveal class="flex flex-col gap-3">
              <h3 class="text-[19px] font-semibold">{{ t('about.missions') }}</h3>
              <ul class="flex flex-col gap-2" data-testid="missions">
                @for (mission of about().missions; track $index) {
                  <li class="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      class="mt-2.5 size-2 shrink-0 rounded-full bg-gold"
                    ></span>
                    {{ mission }}
                  </li>
                }
              </ul>
            </div>
          }
          <dl
            cjdReveal
            class="grid grid-cols-2 gap-4 rounded-[22px] bg-white/10 p-5"
            data-testid="fiche"
          >
            <div>
              <dt class="text-sm text-white/80">{{ t('about.creation') }}</dt>
              <dd class="font-semibold">
                {{ creation() ?? creationPlaceholder() ?? t('about.placeholder') }}
              </dd>
            </div>
            <div>
              <dt class="text-sm text-white/80">{{ t('about.headquarters') }}</dt>
              <dd class="font-semibold">
                {{ headquarters() ?? headquartersPlaceholder() ?? t('about.placeholder') }}
              </dd>
            </div>
            <div>
              <dt class="text-sm text-white/80">{{ t('about.receipt') }}</dt>
              <dd class="font-semibold" dir="ltr">
                {{ receipt() ?? receiptPlaceholder() ?? t('about.placeholder') }}
              </dd>
            </div>
            @if (about().actionArea; as area) {
              <div>
                <dt class="text-sm text-white/80">{{ t('about.actionArea') }}</dt>
                <dd class="font-semibold">{{ area }}</dd>
              </div>
            }
          </dl>
        </div>
      </div>
    </section>
  `,
})
export class About {
  readonly about = input.required<AboutDisplay>();
  readonly settings = input.required<PublicSettings>();
  readonly lang = input.required<Language>();

  protected readonly headquarters = computed(() => valueOf(this.settings(), 'headquarters'));
  protected readonly headquartersPlaceholder = computed(() =>
    placeholderOf(this.settings(), 'headquarters'),
  );
  protected readonly receipt = computed(() => displayOf(this.settings(), 'registration_receipt'));
  protected readonly receiptPlaceholder = computed(() =>
    placeholderOf(this.settings(), 'registration_receipt'),
  );
  protected readonly creationPlaceholder = computed(() =>
    placeholderOf(this.settings(), 'creation_date'),
  );
  /** Date longue dans la langue de la page ; chiffres occidentaux en arabe (comme le reste du site). */
  protected readonly creation = computed(() =>
    formatDate(valueOf(this.settings(), 'creation_date'), this.lang()),
  );
}

/** `2025-05-13` devient « 13 mai 2025 » (ou son équivalent arabe) ; une valeur illisible n'est pas affichée. */
export function formatDate(iso: string | null, language: Language): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return null;
  }
  const locale = language === 'ar' ? 'ar-u-nu-latn' : 'fr-FR';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}
