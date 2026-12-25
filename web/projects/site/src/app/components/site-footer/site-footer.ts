import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { NavSection } from '../../pages/home/nav-sections';
import { linkOn, linkWhatsApp } from '../../settings/formats';
import { PublicSettings, displayOf, placeholderOf, valueOf } from '../../settings/settings.models';
import { AnchorLink } from '../../shared/anchor-link';

/**
 * Pied de page (FR-002, FR-009) : nom et récépissé (repère si vides), réseaux, WhatsApp et e-mail renseignés seulement,
 * liens vers les sections, copyright de l'année en cours. Aucune page « mentions légales » en V1 (le site ne dépose
 * ni cookie ni traceur). Les liens externes sont limités à `https://`.
 */
@Component({
  selector: 'cjd-site-footer',
  imports: [TranslocoDirective, AnchorLink],
  template: `
    <footer *transloco="let t" class="bg-gold px-5 py-9 text-navy lg:px-[120px]">
      <div
        class="mx-auto flex max-w-7xl flex-col gap-6 lg:flex-row lg:items-start lg:justify-between"
      >
        <div class="flex flex-col gap-1">
          <span class="font-heading text-lg font-extrabold">{{
            name() ?? t('footer.placeholder')
          }}</span>
          <span class="text-sm">{{
            t('footer.receipt', { value: receipt() ?? t('footer.placeholder') })
          }}</span>
        </div>

        @if (socials().length > 0) {
          <div class="flex flex-col gap-2">
            <span class="font-bold">{{ t('footer.follow') }}</span>
            <ul class="flex flex-wrap gap-2">
              @for (social of socials(); track social.key) {
                <li>
                  <a
                    [href]="social.href"
                    [attr.rel]="social.external ? 'noopener noreferrer' : null"
                    [attr.target]="social.external ? '_blank' : null"
                    class="inline-flex min-h-11 items-center rounded-lg border border-navy px-3 font-semibold"
                    >{{ t('footer.' + social.key) }}</a
                  >
                </li>
              }
            </ul>
          </div>
        }

        <nav [attr.aria-label]="t('footer.links')">
          <ul class="grid grid-cols-2 gap-x-6">
            @for (section of sections(); track section.id) {
              <li>
                <a
                  [cjdAnchor]="section.id"
                  [anchorPage]="home()"
                  class="inline-flex min-h-11 items-center font-medium underline"
                  >{{ t(section.labelKey) }}</a
                >
              </li>
            }
          </ul>
        </nav>
      </div>
      <p class="mx-auto mt-6 max-w-7xl text-sm">
        {{ t('footer.copyright', { year: year, name: name() ?? t('footer.placeholder') }) }}
      </p>
    </footer>
  `,
})
export class SiteFooter {
  readonly settings = input.required<PublicSettings>();
  readonly sections = input.required<NavSection[]>();
  /** Message WhatsApp prérempli, dans la langue de la page. */
  readonly whatsappMessage = input<string>('');
  /** Page d'accueil des ancres : vide sur l'accueil, `/fr` ailleurs (SPEC 010). */
  readonly home = input('');

  /** Année en cours au moment du rendu : jamais figée dans le code. */
  protected readonly year = new Date().getFullYear();

  protected readonly name = computed(
    () => valueOf(this.settings(), 'name') ?? placeholderOf(this.settings(), 'name'),
  );
  protected readonly receipt = computed(
    () =>
      displayOf(this.settings(), 'registration_receipt') ??
      placeholderOf(this.settings(), 'registration_receipt'),
  );

  protected readonly socials = computed(() => {
    const settings = this.settings();
    const list: { key: string; href: string; external: boolean }[] = [];
    for (const key of ['facebook', 'linkedin', 'youtube']) {
      const href = linkOn(valueOf(settings, key));
      if (href) {
        list.push({ key, href, external: true });
      }
    }
    const whatsapp = linkWhatsApp(valueOf(settings, 'main_phone'), this.whatsappMessage());
    if (whatsapp) {
      list.push({ key: 'whatsapp', href: whatsapp, external: true });
    }
    const email = valueOf(settings, 'email_public');
    if (email) {
      list.push({ key: 'email', href: `mailto:${email}`, external: false });
    }
    return list;
  });
}
