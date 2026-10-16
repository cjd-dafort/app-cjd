import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { TeamAudience } from '../../team/team.models';

/**
 * Section « Devenir partenaire » : une carte par public (grand public et diaspora, ONG et bailleurs de fonds, entreprises
 * privées, institutions publiques). Titre ou texte vide dans la langue affichée : le champ n'est pas affiché, jamais
 * remplacé par l'autre langue ; sans aucun texte, un repère.
 */
@Component({
  selector: 'cjd-audiences',
  imports: [TranslocoDirective],
  template: `
    <section
      *transloco="let t"
      id="audiences"
      aria-labelledby="audiences-title"
      class="scroll-mt-16 border-t border-line bg-white px-5 py-10 lg:px-[120px] lg:py-18"
    >
      <div class="mx-auto flex max-w-7xl flex-col gap-6 lg:gap-9">
        <h2
          id="audiences-title"
          class="text-[28px] leading-snug font-bold text-ink lg:text-[40px] lg:leading-tight ltr:font-heading ltr:text-[31px] ltr:font-extrabold ltr:lg:text-[40px]"
        >
          {{ t('audiences.title') }}
        </h2>
        <ul class="grid grid-cols-1 gap-4 lg:grid-cols-4 lg:gap-6">
          @for (audience of audiences(); track audience.key) {
            <li
              class="flex flex-col gap-2 rounded-[20px] bg-sand p-5"
              [attr.data-audience]="audience.key"
            >
              @if (audience.title) {
                <h3 class="text-[20px] font-bold text-ink">{{ audience.title }}</h3>
              }
              @if (audience.text) {
                <p class="text-base leading-relaxed text-gray">{{ audience.text }}</p>
              } @else if (!audience.title) {
                <p class="audience-placeholder text-gray">{{ t('audiences.placeholder') }}</p>
              }
            </li>
          } @empty {
            <li id="audiences-placeholder" class="text-gray">{{ t('audiences.placeholder') }}</li>
          }
        </ul>
      </div>
    </section>
  `,
})
export class Audiences {
  readonly audiences = input.required<TeamAudience[]>();
}
