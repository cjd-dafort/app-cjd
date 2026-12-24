import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UiAvatar, UiBadge, activityMoment, initialsOf } from 'ui';
import { ActivityDetail } from './activity-detail';
import { AuditLogEntry, DOMAIN_TONES } from './activity.models';

/** Journal à partir de 1024 px (BO-PC-Journal) : Quand, Qui, Action, Détail, Domaine. */
@Component({
  selector: 'bo-activity-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ActivityDetail, UiAvatar, UiBadge],
  template: `
    <div class="overflow-hidden rounded-card border border-line bg-white px-2 pt-1 pb-2">
      <table class="w-full border-collapse text-start text-[14.5px] text-ink">
        <caption class="sr-only">
          Activités, de la plus récente à la plus ancienne
        </caption>
        <thead>
          <tr class="text-[13px] text-gray">
            @for (name of columns; track name) {
              <th scope="col" class="px-3 py-2.5 text-start font-medium whitespace-nowrap">
                {{ name }}
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (item of items(); track item.id) {
            <tr class="border-t border-line-soft">
              <td class="px-3 py-2.5 text-[13px] text-gray xl:whitespace-nowrap">
                <time [attr.datetime]="item.at" [title]="exact(item.at)">{{ when(item.at) }}</time>
              </td>
              <td class="px-3 py-2.5">
                <span class="flex items-center gap-2">
                  <ui-avatar
                    [initials]="initials(item.actorName)"
                    [name]="item.actorName"
                    [size]="30"
                    tone="soft"
                    aria-hidden="true"
                  />
                  <bdi class="min-w-28 [overflow-wrap:anywhere]">{{ item.actorName }}</bdi>
                </span>
              </td>
              <td class="px-3 py-2.5">{{ item.actionLabel }}</td>
              <td class="w-2/5 px-3 py-2.5 text-neutral">
                <bo-activity-detail [detail]="item.detail" [changes]="item.changes" />
              </td>
              <td class="px-3 py-2.5">
                <ui-badge [tone]="tones[item.domain]">{{ item.domainLabel }}</ui-badge>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class ActivityTable {
  readonly items = input.required<AuditLogEntry[]>();
  /** Date de référence : l'heure du dernier chargement. */
  readonly now = input.required<Date>();

  protected readonly columns = ['Quand', 'Qui', 'Action', 'Détail', 'Domaine'];
  protected readonly tones = DOMAIN_TONES;
  protected readonly initials = initialsOf;
  protected readonly exact = exactMoment;

  protected when(iso: string): string {
    return activityMoment(iso, this.now());
  }
}

const EXACT = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'full',
  timeStyle: 'short',
  timeZone: 'Africa/Nouakchott',
});

/** Date et heure complètes, en infobulle. */
export function exactMoment(iso: string): string {
  return EXACT.format(new Date(iso));
}
