import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { Reveal } from '../../shared/reveal';
import { PublicSettings, PublicValue } from '../../settings/settings.models';
import { TeamAudience } from '../../team/team.models';
import { DonationNumber } from '../donation-number/donation-number';
import { Audiences } from '../team/audiences';
import { AnchorLink } from '../../shared/anchor-link';

/**
 * « Nous soutenir » (SPEC 008, US3, maquettes `Main` et `Desktop`, ancre `donation` ciblée par « Faire un don ») :
 * numéros Bankily et Masrvi avec « Copier », nom du bénéficiaire, puis les publics cibles et « Proposer un partenariat »
 * (lien fixe vers le contact). Un numéro ou un bénéficiaire absent affiche son repère, sans bouton (constitution V).
 */
@Component({
  selector: 'cjd-support',
  imports: [TranslocoDirective, DonationNumber, Audiences, Reveal, AnchorLink],
  template: `
    <div *transloco="let t" id="donation" class="scroll-mt-16">
      <section
        aria-labelledby="donation-title"
        class="bg-navy px-5 py-16 text-white lg:px-[120px] lg:py-24"
      >
        <div
          cjdReveal
          class="mx-auto flex max-w-6xl flex-col gap-8 lg:flex-row lg:items-center lg:gap-16"
        >
          <h2
            id="donation-title"
            class="text-[28px] leading-snug font-bold text-balance lg:flex-1 lg:text-[40px] lg:leading-tight ltr:font-heading ltr:font-extrabold"
          >
            {{ t('support.title') }}
          </h2>
          <div class="flex flex-col gap-4 rounded-[22px] bg-white p-6 text-ink lg:flex-1 lg:p-8">
            <h3 class="text-[21px] font-bold text-navy ltr:font-heading ltr:font-extrabold">
              {{ t('support.mobileTitle') }}
            </h3>
            <ul class="flex flex-col gap-3">
              <li
                class="flex flex-wrap items-center justify-between gap-2"
                data-testid="donation-bankily"
              >
                <span class="font-semibold">{{ t('support.bankily') }}</span>
                <cjd-donation-number
                  [datum]="datum('donation_bankily') ?? { placeholder: t('support.placeholder') }"
                />
              </li>
              <li
                class="flex flex-wrap items-center justify-between gap-2"
                data-testid="donation-masrvi"
              >
                <span class="font-semibold">{{ t('support.masrvi') }}</span>
                <cjd-donation-number
                  [datum]="datum('donation_masrvi') ?? { placeholder: t('support.placeholder') }"
                />
              </li>
            </ul>
            <p class="text-base" data-testid="donation-beneficiary">
              <span class="text-gray">{{ t('support.beneficiary') }} :</span>
              <strong class="ms-1 text-navy">{{
                datum('donation_beneficiary')?.value ??
                  datum('donation_beneficiary')?.placeholder ??
                  t('support.placeholder')
              }}</strong>
            </p>
          </div>
        </div>
      </section>
      <cjd-audiences [audiences]="audiences()" />
      <div class="bg-white px-5 pb-12 text-center lg:px-[120px]">
        <a
          id="support-partnership"
          cjdAnchor="contact"
          class="inline-flex min-h-11 items-center rounded-xl bg-gold px-6 font-bold text-navy"
          >{{ t('support.partnership') }}</a
        >
      </div>
    </div>
  `,
})
export class Support {
  readonly settings = input.required<PublicSettings>();
  readonly audiences = input.required<TeamAudience[]>();

  protected datum(key: string): PublicValue | undefined {
    return this.settings().settings[key];
  }
}
