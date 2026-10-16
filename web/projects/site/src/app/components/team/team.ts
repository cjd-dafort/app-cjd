import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { UiImage } from 'ui';
import { TeamMember, initials } from '../../team/team.models';

/**
 * Section « L'équipe » (maquettes `Main`, `Desktop`, `Mobile-AR`, `Desktop-AR`) : un portrait 1:1 (ou les initiales sur
 * fond bleu), le nom, la fonction dans la langue affichée. Une fonction vide n'est pas remplacée par l'autre langue.
 * Aucun membre : un repère, rien d'inventé.
 */
@Component({
  selector: 'cjd-team',
  imports: [TranslocoDirective, UiImage],
  template: `
    <section
      *transloco="let t"
      id="team"
      aria-labelledby="team-title"
      class="scroll-mt-16 border-t border-line bg-white px-5 py-10 lg:px-[120px] lg:py-18"
    >
      <div class="mx-auto flex max-w-7xl flex-col gap-6 lg:gap-9">
        <h2
          id="team-title"
          class="text-[28px] leading-snug font-bold text-ink lg:text-[48px] lg:leading-tight ltr:font-heading ltr:text-[31px] ltr:font-extrabold ltr:lg:text-[48px]"
        >
          {{ t('team.title') }}
        </h2>
        @if (members().length > 0) {
          <ul class="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
            @for (member of members(); track member.id) {
              <li class="flex flex-col items-center gap-3 text-center">
                @if (member.portrait; as portrait) {
                  <ui-image
                    class="block w-full max-w-[220px] overflow-hidden rounded-full"
                    [image]="{ ...portrait, alt: member.name, missingAlt: false }"
                    sizes="(max-width: 1024px) 45vw, 220px"
                  />
                } @else {
                  <span
                    aria-hidden="true"
                    class="flex aspect-square w-full max-w-[220px] items-center justify-center rounded-full bg-blue text-[40px] font-bold text-white"
                    >{{ initials(member.name) }}</span
                  >
                }
                <p class="text-[18px] font-bold text-ink">{{ member.name }}</p>
                @if (member.role) {
                  <p class="text-base text-gray">{{ member.role }}</p>
                }
              </li>
            }
          </ul>
        } @else {
          <p id="team-placeholder" class="text-gray">{{ t('team.placeholder') }}</p>
        }
      </div>
    </section>
  `,
})
export class Team {
  readonly members = input.required<TeamMember[]>();
  protected readonly initials = initials;
}
