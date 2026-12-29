import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { UiBadge, UiIcon, UiSwitch, actionWhere } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { conflictOf } from '../../shared/api-errors';
import { ActionDeleteDialog } from './action-delete-dialog';
import { arPublishable, missingForPublication } from './action-content';
import {
  ActionAdmin,
  ActionListItem,
  STATUS_LABELS,
  inSiteOrder,
  statusTone,
} from './actions.models';
import { ActionsService } from './actions.service';
import { revisionDate } from './revision-summary';
import { schoolYearLabel } from './school-year';

/**
 * Fiche d'une action (panneau de `BO-PC-Actions`, SPEC 006.3) : ce qui se règle sans toucher au contenu (à la une,
 * ordre, publication, suppression), et « Modifier » qui ouvre l'éditeur. À côté de la liste sur ordinateur, pleine page
 * au téléphone (liens directs ; la liste y ouvre l'éditeur).
 */
@Component({
  selector: 'bo-action-sheet',
  imports: [RouterLink, UiBadge, UiIcon, UiSwitch, ActionDeleteDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './action-sheet.html',
})
export class ActionSheet {
  private readonly service = inject(ActionsService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly deletion = viewChild(ActionDeleteDialog);

  readonly id = input.required<string>();

  /** Dès 1024 px la liste porte déjà le `h1` de la page : la fiche commence alors au niveau 2. */
  readonly wide = signal(false);
  readonly action = signal<ActionAdmin | null>(null);
  readonly items = signal<ActionListItem[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly conflicted = signal(false);
  readonly message = signal<string | null>(null);
  /** Position montrée par l'interrupteur pendant l'envoi ; `null` : celle de l'action. */
  private readonly pending = signal<boolean | null>(null);

  protected readonly statusLabels = STATUS_LABELS;
  protected readonly tone = computed(() => statusTone(this.action()?.status ?? 'DRAFT'));
  protected readonly online = computed(() => {
    const status = this.action()?.status;
    return !!status && status !== 'DRAFT';
  });
  private readonly item = computed(() => this.items().find((a) => a.id === this.action()?.id));
  /** Année où l'action est rangée : celle du site si elle est en ligne. */
  private readonly year = computed(
    () => this.item()?.schoolYear ?? this.action()?.working.schoolYear ?? null,
  );
  protected readonly yearLabel = computed(() => {
    const year = this.year();
    return year === null ? '' : schoolYearLabel(year);
  });
  private readonly siblings = computed(() => {
    const year = this.year();
    return year === null ? [] : inSiteOrder(this.items(), year);
  });
  private readonly index = computed(() =>
    this.siblings().findIndex((a) => a.id === this.action()?.id),
  );
  protected readonly position = computed(() =>
    this.index() < 0 ? '' : `${this.index() + 1} sur ${this.siblings().length}`,
  );
  protected readonly featured = computed(
    () =>
      this.pending() ??
      (this.online() ? !!this.item()?.featured : !!this.action()?.working.featured),
  );
  /** L'action à la une ne se déplace pas ; les autres ne passent pas devant elle. */
  protected readonly canMoveUp = computed(
    () => this.index() > 0 && !this.siblings()[this.index() - 1].featured,
  );
  protected readonly canMoveDown = computed(
    () => this.index() >= 0 && this.index() < this.siblings().length - 1,
  );
  protected readonly featuredHint = computed(() => {
    const later = this.online() ? '' : ' Prend effet à la publication.';
    if (this.featured()) {
      return `Grand format, en tête de ${this.yearLabel()}.${later}`;
    }
    const other = this.siblings().find((a) => a.featured && a.id !== this.action()?.id);
    return other
      ? `Remplacerait « ${other.title ?? 'Sans titre'} ».${later}`
      : `Aucune action à la une cette année.${later}`;
  });
  protected readonly heading = computed(() => {
    const action = this.action();
    return action ? (action.working.title.fr ?? 'Sans titre') : 'Fiche de l’action';
  });
  protected readonly where = computed(() => {
    const working = this.action()?.working;
    return working ? actionWhere(working.place.fr, working.date, 'fr') : '';
  });
  protected readonly arIncomplete = computed(() => {
    const working = this.action()?.working;
    return !!working && !arPublishable(working);
  });
  protected readonly lastModification = computed(() => {
    const action = this.action();
    if (!action?.updatedAt) {
      return 'Aucune';
    }
    const when = revisionDate(action.updatedAt);
    return action.updatedBy ? `${action.updatedBy} · ${when}` : when;
  });
  protected readonly canDelete = computed(() => this.session.isAdmin());

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    effect(() => {
      this.id();
      untracked(() => {
        this.message.set(null);
        void this.load();
      });
    });
    // L'ordre a changé dans la liste voisine : la position et la une de la fiche suivent.
    let seen = this.service.changes();
    effect(() => {
      const changes = this.service.changes();
      untracked(() => {
        if (changes !== seen && !this.busy()) {
          void this.load();
        }
        seen = changes;
      });
    });
  }

  /** « Recharger » disparaît avec l'erreur : le focus passe au titre de la fiche. */
  protected async reload(): Promise<void> {
    await this.load();
    afterNextRender(() => document.getElementById('sheet-heading')?.focus(), {
      injector: this.injector,
    });
  }

  protected async load(): Promise<void> {
    const id = this.id();
    if (this.action()?.id !== id) {
      this.action.set(null);
      this.loading.set(true);
    }
    this.error.set(null);
    this.conflicted.set(false);
    try {
      const [action, list] = await Promise.all([this.service.read(id), this.service.list()]);
      if (this.id() === id) {
        this.action.set(action);
        this.items.set(list.actions);
      }
    } catch (e) {
      if (this.id() === id) {
        this.error.set(messageError(e));
      }
    } finally {
      if (this.id() === id) {
        this.loading.set(false);
      }
    }
  }

  protected async feature(value: boolean): Promise<void> {
    const action = this.action();
    if (!action || this.busy()) {
      return;
    }
    this.pending.set(value);
    await this.run(async () => {
      const result = await this.service.feature(action.id, action.version, value);
      this.action.set(result.action);
      const replaced = result.unfeatured.map((title) => `« ${title} »`).join(', ');
      return value
        ? `Action mise à la une.${replaced ? ` ${replaced} redevient une carte normale.` : ''}`
        : 'Action retirée de la une.';
    });
    this.pending.set(null);
  }

  protected async move(delta: -1 | 1): Promise<void> {
    const year = this.year();
    if (year === null || !(delta < 0 ? this.canMoveUp() : this.canMoveDown())) {
      return;
    }
    const ids = this.siblings().map((a) => a.id);
    const from = this.index();
    [ids[from], ids[from + delta]] = [ids[from + delta], ids[from]];
    await this.run(async () => {
      await this.service.reorder(year, ids);
      return `Action déplacée en position ${from + delta + 1} sur ${ids.length}.`;
    });
  }

  /** FR-004 : s'il manque un élément français, l'éditeur s'ouvre et dit lequel ; rien n'est publié. */
  protected async publish(): Promise<void> {
    const action = this.action();
    if (!action || this.busy()) {
      return;
    }
    if (missingForPublication(action.working, action.photo?.alt ?? null)) {
      await this.router.navigate(['/actions', action.id, 'edit'], { state: { publish: true } });
      return;
    }
    await this.run(async () => {
      const result = await this.service.publish(action.id, action.version);
      this.action.set(result.action);
      return 'Action publiée. Le site l’affiche dans la minute.';
    });
  }

  protected async unpublish(): Promise<void> {
    const action = this.action();
    if (!action) {
      return;
    }
    await this.run(async () => {
      this.action.set(await this.service.unpublish(action.id, action.version));
      return 'Action dépubliée : elle n’est plus sur le site et redevient un brouillon.';
    });
  }

  protected askDeletion(): void {
    this.deletion()?.open();
  }

  protected async afterDeletion(): Promise<void> {
    await this.router.navigate(['/actions'], { state: { notice: 'Action supprimée.' } });
  }

  /** Une opération à la fois ; ensuite la liste voisine et la fiche sont relues. */
  private async run(operation: () => Promise<string>): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.message.set(null);
    this.error.set(null);
    this.conflicted.set(false);
    try {
      const message = await operation();
      this.service.notifyChange();
      await this.load();
      this.message.set(message);
    } catch (e) {
      const conflict = conflictOf(e, 'Cette action a été modifiée ailleurs.');
      this.conflicted.set(!!conflict);
      this.error.set(
        conflict
          ? `Cette action a été modifiée${conflict.updatedBy ? ` par ${conflict.updatedBy}` : ' ailleurs'}${
              conflict.updatedAt ? ` (${revisionDate(conflict.updatedAt)})` : ''
            }. Rien n’a changé.`
          : messageError(e),
      );
    } finally {
      this.busy.set(false);
    }
  }
}
