import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ActivityChange } from './activity.models';

/**
 * Détail d'une activité (SPEC 011.1, FR-002 et FR-024) : « Transport · catégorie : Autres → Transport », « Aminata D. :
 * Éditeur → Trésorier ». Chaque valeur a son `<bdi>` : sans lui, deux valeurs arabes s'afficheraient dans l'ordre
 * inverse et l'ancienne semblerait la nouvelle. Le lecteur d'écran entend « remplacé par », la flèche est décorative.
 */
@Component({
  selector: 'bo-activity-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '[overflow-wrap:anywhere]' },
  template: `<bdi>{{ detail() }}</bdi>
    @for (change of changes(); track $index) {
      {{ separator($first, change)
      }}<span data-testid="activity-change"
        >{{ change.field ? change.field + ' : ' : '' }}
        @if (change.masked) {
          modifié
        } @else {
          <bdi>{{ change.from ?? '(vide)' }}</bdi
          >{{ ' ' }}<span aria-hidden="true">→</span><span class="sr-only">remplacé par</span
          >{{ ' ' }}<bdi>{{ change.to ?? '(vide)' }}</bdi>
        }
      </span>
    }`,
})
export class ActivityDetail {
  readonly detail = input.required<string>();
  readonly changes = input<ActivityChange[]>([]);

  protected separator(first: boolean, change: ActivityChange): string {
    if (!first) {
      return '; ';
    }
    return change.field ? '· ' : ': ';
  }
}
