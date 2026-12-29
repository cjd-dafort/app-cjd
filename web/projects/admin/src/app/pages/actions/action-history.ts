import {
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { messageError } from '../../auth/errors';
import { UndoToast } from '../../shared/undo-toast';
import { wideScreen } from '../../shared/wide-screen';
import { ActionsService } from './actions.service';
import { ActionAdmin, ActionContent, RestoreResult, Revision } from './actions.models';
import { datedVersion, revisionDate, revisionSummary, revisionTitle } from './revision-summary';
import { HttpErrorResponse } from '@angular/common/http';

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
  private readonly injector = inject(Injector);
  private readonly toast = inject(UndoToast);
  protected readonly wide = wideScreen();

  readonly id = input.required<string>();

  readonly action = signal<ActionAdmin | null>(null);
  readonly items = signal<Revision[]>([]);
  readonly hasMore = signal(false);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);

  protected readonly title = computed(() => this.action()?.working.title.fr ?? 'Sans titre');

  private readonly chosen = signal<string | null>(null);
  /** Version affichée à droite sur ordinateur : la choisie, sinon la première restaurable. */
  protected readonly current = computed(() => {
    const items = this.items();
    return (
      items.find((r) => r.id === this.chosen()) ??
      items.find((r) => r.restorable) ??
      items[0] ??
      null
    );
  });
  protected readonly confirming = signal(false);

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
      await this.goneOr(e);
    } finally {
      this.loading.set(false);
      // Arrivée sur l'écran : le focus va au titre, pour que le lecteur d'écran annonce la nouvelle page.
      afterNextRender(() => document.getElementById('history-heading')?.focus(), {
        injector: this.injector,
      });
    }
  }

  protected async more(): Promise<void> {
    const last = this.items().at(-1);
    if (!last || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      const page = await this.service.revisions(this.id(), last.id);
      this.items.update((items) => [...items, ...page.items]);
      this.hasMore.set(page.hasMore);
      // Le bouton recule ou disparaît : la position au clavier passe à la première version ajoutée (SPEC 027, FR-009),
      // sauf si la personne est allée ailleurs pendant le chargement.
      const active = document.activeElement;
      const waiting = active === document.body || active?.id === 'button-more-history';
      const target = page.items[0] ?? (page.hasMore ? null : last);
      if (target && waiting) {
        afterNextRender(() => document.getElementById(`revision-${target.id}`)?.focus(), {
          injector: this.injector,
        });
      }
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected select(revision: Revision): void {
    this.chosen.set(revision.id);
    this.confirming.set(false);
  }

  protected askRestore(): void {
    this.confirming.set(true);
    this.focus('button-restore-cancel');
  }

  protected cancelRestore(): void {
    this.confirming.set(false);
    this.focus('button-restore');
  }

  protected dayOf(revision: Revision): string {
    return this.whenOf(revision).split(' à ')[0];
  }

  private focus(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }

  /** Sur ordinateur, on reste sur l'historique ; « Annuler » remet la version de travail d'avant. */
  private async restored(before: ActionContent, result: RestoreResult): Promise<void> {
    this.confirming.set(false);
    this.chosen.set(null);
    const warning = result.warnings.length ? ' (photo introuvable : choisissez-en une)' : '';
    this.toast.show(
      'Version restaurée dans la version de travail' + warning,
      () => void this.undoRestore(before, result.action.version),
    );
    await this.load();
    this.focus('history-detail-title');
  }

  private async undoRestore(before: ActionContent, version: number): Promise<void> {
    try {
      await this.service.save(this.id(), { ...before, version });
      this.service.notifyChange();
      this.toast.show('Modifications annulées');
    } catch (e) {
      this.toast.fail(messageError(e));
    }
    await this.load();
  }

  protected async restore(revision: Revision): Promise<void> {
    const action = this.action();
    if (!action || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      const result = await this.service.restore(action.id, revision.id, action.version);
      this.service.notifyChange();
      if (result.unchanged) {
        this.message.set('Cette version est déjà la version de travail.');
        return;
      }
      if (this.wide()) {
        await this.restored(action.working, result);
        return;
      }
      await this.router.navigate(['/actions', action.id, 'edit'], {
        state: { restored: true, warnings: result.warnings },
      });
    } catch (e) {
      await this.goneOr(e);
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
    return revisionDate(revision.createdAt);
  }

  protected restoreLabel(revision: Revision): string {
    return `Restaurer la ${datedVersion(revision.createdAt)}`;
  }

  /** Action supprimée entre-temps (autre onglet, autre administrateur) : retour à la liste avec un message. */
  private async goneOr(e: unknown): Promise<void> {
    if (e instanceof HttpErrorResponse && e.status === 404) {
      this.service.notifyChange();
      await this.router.navigate(['/actions'], {
        state: { notice: 'Cette action n’existe plus.' },
      });
      return;
    }
    this.error.set(messageError(e));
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
