import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { UiImage } from 'ui';
import { TeamPartner } from '../../team/team.models';

/**
 * Section « Ils nous accompagnent » : les logos des partenaires visibles. Un logo n'est cliquable que si le partenaire a
 * un lien ; il s'ouvre dans un nouvel onglet sans transmettre l'origine du site (annoncé aux lecteurs d'écran).
 */
@Component({
  selector: 'cjd-partners',
  imports: [TranslocoDirective, UiImage, NgTemplateOutlet],
  template: `
    <section
      *transloco="let t"
      id="partners"
      aria-labelledby="partners-title"
      class="scroll-mt-16 border-t border-line bg-sand px-5 py-10 lg:px-[120px] lg:py-18"
    >
      <div class="mx-auto flex max-w-7xl flex-col gap-6 lg:gap-9">
        <h2
          id="partners-title"
          class="text-[28px] leading-snug font-bold text-ink lg:text-[40px] lg:leading-tight ltr:font-heading ltr:text-[31px] ltr:font-extrabold ltr:lg:text-[40px]"
        >
          {{ t('partners.title') }}
        </h2>
        @if (partners().length > 0) {
          <ul class="grid grid-cols-2 gap-4 lg:grid-cols-5 lg:gap-6">
            @for (partner of partners(); track partner.id) {
              <li class="flex items-center justify-center rounded-[18px] bg-white p-4">
                @if (partner.link; as link) {
                  <a
                    [href]="link"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="flex min-h-11 w-full items-center justify-center"
                  >
                    <ng-container
                      *ngTemplateOutlet="logo; context: { $implicit: partner }"
                    ></ng-container>
                    <span class="sr-only">{{ partner.name }} — {{ t('partners.newTab') }}</span>
                  </a>
                } @else {
                  <ng-container
                    *ngTemplateOutlet="logo; context: { $implicit: partner }"
                  ></ng-container>
                }
              </li>
            }
          </ul>
        } @else {
          <p id="partners-placeholder" class="text-gray">{{ t('partners.placeholder') }}</p>
        }
      </div>
    </section>

    <ng-template #logo let-partner>
      @if (partner.logo; as image) {
        <ui-image
          class="block w-24 lg:w-32"
          [image]="{ ...image, alt: partner.link ? '' : partner.name, missingAlt: false }"
          sizes="128px"
        />
      } @else {
        <span class="text-base font-semibold text-navy">{{ partner.name }}</span>
      }
    </ng-template>
  `,
})
export class Partners {
  readonly partners = input.required<TeamPartner[]>();
}
