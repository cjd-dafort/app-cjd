import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { Language } from '../../language';
import { Reveal } from '../../shared/reveal';
import { ContactForm } from '../contact-form/contact-form';
import { linkWhatsApp } from '../../settings/formats';
import { PublicSettings, displayOf, placeholderOf, valueOf } from '../../settings/settings.models';

/**
 * « Contact » (SPEC 008, US5) : coordonnées des paramètres (téléphone, second téléphone, e-mail, siège dans la langue
 * de la page) et « Écrire sur WhatsApp » vers le téléphone principal, avec un message prérempli dans la langue de la
 * page. Un champ obligatoire vide affiche son repère ; un champ facultatif vide est masqué ; le lien WhatsApp est masqué
 * sans téléphone. Le formulaire de contact (SPEC 009) occupe l'emplacement `contact-form`.
 */
@Component({
  selector: 'cjd-contact',
  imports: [TranslocoDirective, Reveal, ContactForm],
  template: `
    <section
      *transloco="let t"
      id="contact"
      aria-labelledby="contact-title"
      class="scroll-mt-16 bg-sand px-5 py-16 lg:px-[120px] lg:py-24"
    >
      <div cjdReveal class="mx-auto flex max-w-6xl flex-col gap-8 lg:flex-row lg:gap-16">
        <div class="flex flex-col gap-6 lg:flex-1">
          <h2
            id="contact-title"
            class="text-[28px] leading-snug font-bold text-balance text-ink lg:text-[40px] lg:leading-tight ltr:font-heading ltr:font-extrabold"
          >
            {{ t('contact.title') }}
          </h2>
          <dl class="flex flex-col gap-4" data-testid="contact-details">
            <div class="flex flex-col">
              <dt class="text-sm text-gray">{{ t('contact.phone') }}</dt>
              <dd class="text-lg font-semibold text-navy" dir="ltr">
                {{ phone() ?? placeholder('main_phone', t('contact.placeholder')) }}
              </dd>
            </div>
            @if (secondaryPhone(); as second) {
              <div class="flex flex-col">
                <dt class="text-sm text-gray">{{ t('contact.secondaryPhone') }}</dt>
                <dd class="text-lg font-semibold text-navy" dir="ltr">{{ second }}</dd>
              </div>
            }
            <div class="flex flex-col">
              <dt class="text-sm text-gray">{{ t('contact.email') }}</dt>
              <dd class="text-lg font-semibold text-navy">
                @if (email(); as address) {
                  <a [href]="'mailto:' + address" class="underline" dir="ltr">{{ address }}</a>
                } @else {
                  {{ placeholder('email_public', t('contact.placeholder')) }}
                }
              </dd>
            </div>
            <div class="flex flex-col">
              <dt class="text-sm text-gray">{{ t('contact.headquarters') }}</dt>
              <dd class="text-lg font-semibold text-navy">
                {{ headquarters() ?? placeholder('headquarters', t('contact.placeholder')) }}
              </dd>
            </div>
          </dl>
          @if (whatsapp(t('contact.whatsappMessage')); as href) {
            <a
              id="contact-whatsapp"
              [href]="href"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-11 items-center self-start rounded-xl bg-navy px-6 font-bold text-white"
              >{{ t('contact.whatsapp') }} <span class="sr-only">{{ t('contact.newTab') }}</span></a
            >
          }
        </div>
        <!-- Formulaire de contact (SPEC 009) : l'ancre contact-form est celle de la redirection sans JavaScript. -->
        <div id="contact-form" class="scroll-mt-16 lg:flex-1">
          <cjd-contact-form [lang]="lang()" [whatsapp]="whatsapp(t('contact.whatsappMessage'))" />
        </div>
      </div>
    </section>
  `,
})
export class Contact {
  readonly settings = input.required<PublicSettings>();
  /** Langue de la page : enregistrée avec chaque message du formulaire. */
  readonly lang = input.required<Language>();

  protected readonly phone = computed(() => displayOf(this.settings(), 'main_phone'));
  protected readonly secondaryPhone = computed(() => displayOf(this.settings(), 'secondary_phone'));
  protected readonly email = computed(() => valueOf(this.settings(), 'email_public'));
  protected readonly headquarters = computed(() => valueOf(this.settings(), 'headquarters'));

  /** Repère du paramètre, ou le repère générique du dictionnaire quand même le repère manque (API injoignable). */
  protected placeholder(key: string, fallback: string): string {
    return placeholderOf(this.settings(), key) ?? fallback;
  }

  protected whatsapp(message: string): string | null {
    return linkWhatsApp(valueOf(this.settings(), 'main_phone'), message);
  }
}
