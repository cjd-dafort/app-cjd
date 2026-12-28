import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UiAvatar, activityMoment, dayHeading, dayKey, initialsOf } from 'ui';
import { ActivityDetail } from './activity-detail';
import { exactMoment } from './activity-format';
import { AuditLogEntry } from './activity.models';

/** Auteurs qui ne sont pas des personnes : libellé entier, jamais réduit à un prénom. */
const NOT_PEOPLE = ['Publication automatique', 'Compte supprimé'];

interface DayGroup {
  key: string;
  heading: string;
  items: AuditLogEntry[];
}

/** Journal au téléphone (BO-Mobile-Journal) : une carte, les activités groupées par jour. */
@Component({
  selector: 'bo-activity-day-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ActivityDetail, UiAvatar],
  template: `
    <div class="overflow-hidden rounded-card border border-line bg-white pb-1">
      @for (group of groups(); track group.key) {
        <section [attr.aria-labelledby]="'day-' + group.key">
          <h2
            [id]="'day-' + group.key"
            class="px-3.5 pt-3 pb-1 font-body text-[13px] font-semibold text-gray"
          >
            {{ group.heading }}
          </h2>
          <ul>
            @for (item of group.items; track item.id) {
              <li class="flex gap-2.5 border-b border-line-soft px-3.5 py-2.5">
                <ui-avatar
                  [initials]="initials(item.actorName)"
                  [name]="item.actorName"
                  [size]="34"
                  tone="soft"
                  aria-hidden="true"
                />
                <div class="flex min-w-0 flex-col gap-0.5 text-[14.5px] leading-tight text-ink">
                  <p class="[overflow-wrap:anywhere]">
                    <strong class="font-semibold"
                      ><bdi>{{ shortName(item.actorName) }}</bdi></strong
                    >
                    {{ item.actionLabel }}
                  </p>
                  <bo-activity-detail
                    class="text-neutral"
                    [detail]="item.detail"
                    [changes]="item.changes"
                  />
                  <p class="text-[13px] leading-tight text-gray">
                    <time [attr.datetime]="item.at" [title]="exact(item.at)">{{
                      when(item.at)
                    }}</time>
                    · {{ item.domainLabel }}
                  </p>
                </div>
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
})
export class ActivityDayList {
  readonly items = input.required<AuditLogEntry[]>();
  readonly now = input.required<Date>();

  protected readonly initials = initialsOf;
  protected readonly exact = exactMoment;

  protected readonly groups = computed(() => {
    const groups: DayGroup[] = [];
    for (const item of this.items()) {
      const key = dayKey(new Date(item.at));
      const last = groups.at(-1);
      if (last?.key === key) {
        last.items.push(item);
      } else {
        groups.push({ key, heading: dayHeading(item.at, this.now()), items: [item] });
      }
    }
    return groups;
  });

  protected shortName(name: string): string {
    return NOT_PEOPLE.includes(name) ? name : name.trim().split(/\s+/)[0] || name;
  }

  protected when(iso: string): string {
    return activityMoment(iso, this.now(), { grouped: true });
  }
}
