import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { messageError } from '../../auth/errors';
import { ActionsService } from './actions.service';
import { ActionAdmin, Revision, RestoreWarning } from './actions.models';
import { revisionSummary, revisionTitle } from './revision-summary';

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Nouakchott',
});

/**
 * Historique des versions d'une action (SPEC 006.2) : `BO-Mobile-Action-Historique` et `BO-PC-Action-Historique`.
 * « Restaurer » recopie une ancienne version dans la version de travail ; rien n'est publié avant « Publier ».
 */
@Component({
  selector: 'bo-action-history',
  imports: [RouterLink],
  templateUrl: './action-history.html',
})
export class ActionHistory {
  private readonly service = inject(ActionsService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  readonly action = signal<ActionAdmin | null>(null);
  readonly items = signal<Revision[]>([]);
  readonly hasMore = signal(false);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly warnings = signal<RestoreWarning[]>([]);

  protected readonly title = computed(() => this.action()?.working.title.fr ?? 'Sans titre');

  constructor() {
    effect(() => {
      this.id();
      untracked(() => void this.load());
    });
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [action, page] = await Promise.all([
        this.service.read(this.id()),
        this.service.revisions(this.id()),
      ]);
      this.action.set(action);
      this.items.set(page.items);
      this.hasMore.set(page.hasMore);
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected async more(): Promise<void> {
    const last = this.items().at(-1);
    if (!last || this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      const page = await this.service.revisions(this.id(), last.id);
      this.items.update((items) => [...items, ...page.items]);
      this.hasMore.set(page.hasMore);
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async restore(revision: Revision): Promise<void> {
    const action = this.action();
    if (!action || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    this.warnings.set([]);
    try {
      const result = await this.service.restore(action.id, revision.id, action.version);
      this.service.notifyChange();
      if (result.unchanged) {
        this.message.set('Cette version est déjà la version de travail : rien n’a changé.');
        return;
      }
      this.warnings.set(result.warnings);
      await this.router.navigate(['/actions', action.id], {
        state: { restored: true, warnings: result.warnings },
      });
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected titleOf(revision: Revision): string {
    return revisionTitle(revision);
  }

  protected summaryOf(revision: Revision): string {
    return revisionSummary(revision);
  }

  protected whenOf(revision: Revision): string {
    return FORMAT_DATE.format(new Date(revision.createdAt));
  }

  /** « 12 oct. 2026 à 18:02 · Fatoumata N’Diaye ». */
  protected traceOf(revision: Revision): string {
    return `${this.whenOf(revision)} · ${revision.createdBy ?? 'Auteur inconnu'}`;
  }

  protected dot(revision: Revision): string {
    return revision.role === 'WORKING'
      ? 'bg-warning'
      : revision.role === 'ONLINE'
        ? 'bg-success'
        : 'bg-muted';
  }
}
