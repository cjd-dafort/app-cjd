import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AvatarTone, UiAvatar } from '../avatar/avatar';

const TONES: AvatarTone[] = ['success', 'gold', 'soft'];
import { capitalize, relativeDate } from '../relative-date/relative-date';

/** Une activité de l'équipe (journal, SPEC 011). */
export interface UiActivity {
  actorName: string;
  label: string;
  at: string;
}

/** Initiales d'un nom : deux lettres au plus (« Fatoumata N. » → « FN »). */
export function initialsOf(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter((word) => /\p{L}/u.test(word))
    .map((word) => [...word.match(/\p{L}/u)![0]][0].toUpperCase());
  return (
    letters.length > 1 ? letters[0] + letters[letters.length - 1] : (letters[0] ?? '?')
  ).slice(0, 2);
}

/**
 * Fil d'activité (BO-Mobile-Accueil « Dernières modifications », BO-PC-Accueil « Activité de l'équipe », journal
 * complet) : pastille d'initiales, auteur en gras, libellé enregistré par le module, date relative (FR-004) dans une
 * balise `time` qui porte la date exacte.
 */
@Component({
  selector: 'ui-activity-feed',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAvatar],
  template: `
    @if (items().length === 0) {
      <p class="text-[14px] text-gray">{{ emptyText() }}</p>
    } @else {
      <ul class="flex flex-col gap-3.5">
        @for (item of items(); track $index) {
          <li class="flex gap-3">
            <ui-avatar
              [initials]="initials(item.actorName)"
              [name]="item.actorName"
              [size]="32"
              [tone]="tone(item.actorName)"
              aria-hidden="true"
            />
            <span class="flex min-w-0 flex-col gap-0.5 text-[14.5px] leading-snug lg:text-[14px]">
              <span class="break-words"
                ><strong class="font-semibold">{{ item.actorName }}</strong> ·
                {{ item.label }}</span
              >
              <time
                class="text-[13px] text-gray lg:text-[12.5px]"
                [attr.datetime]="item.at"
                [title]="exact(item.at)"
                >{{ when(item.at) }}</time
              >
            </span>
          </li>
        }
      </ul>
    }
  `,
})
export class UiActivityFeed {
  readonly items = input.required<UiActivity[]>();
  readonly emptyText = input('Aucune activité récente');
  /** `exact` : date et heure complètes (journal), au lieu de la date relative (accueil). */
  readonly dateMode = input<'relative' | 'exact'>('relative');
  /** Date de référence (tests) ; par défaut, l'heure de l'affichage. */
  readonly now = input<Date | null>(null);

  /** Teinte stable par personne (BO-PC-Accueil : une couleur par auteur), pas par rang. */
  protected tone(name: string): AvatarTone {
    let hash = 0;
    for (const char of name) {
      hash = (hash * 31 + char.codePointAt(0)!) | 0;
    }
    return TONES[Math.abs(hash) % TONES.length];
  }

  protected initials(name: string): string {
    return initialsOf(name);
  }

  protected when(iso: string): string {
    if (this.dateMode() === 'exact') {
      return capitalize(this.exact(iso));
    }
    return capitalize(relativeDate(iso, this.now() ?? new Date()));
  }

  protected exact(iso: string): string {
    return new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone: 'Africa/Nouakchott',
    }).format(new Date(iso));
  }
}
