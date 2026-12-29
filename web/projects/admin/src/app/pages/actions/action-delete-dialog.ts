import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { messageError } from '../../auth/errors';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { wideScreen } from '../../shared/wide-screen';
import { ActionAdmin } from './actions.models';
import { ActionsService } from './actions.service';

/** Confirmation de suppression d'une action (SPEC 006.2), ouverte depuis la fiche et depuis l'éditeur du téléphone. */
@Component({
  selector: 'bo-action-delete-dialog',
  imports: [BoConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <bo-confirm-dialog
      #dialog
      dialogId="confirmation-delete"
      heading="Supprimer cette action ?"
      confirmLabel="Supprimer"
      confirmLabelWide="Supprimer l’action"
      tone="danger"
      [sheet]="true"
      [busy]="busy()"
      confirmId="button-delete-confirm"
      [cancelLabel]="wide() ? 'Retour' : 'Annuler'"
      cancelId="button-delete-cancel"
      returnFocusId="button-delete"
      (confirm)="delete()"
      (cancel)="dialog.close()"
    >
      <p id="delete-text">
        @if (action().status === 'DRAFT') {
          « {{ action().working.title.fr ?? 'Sans titre' }} » sera supprimée du backoffice. Elle n’a
          jamais été publiée : le site n’est pas touché. Ses photos restent dans la médiathèque.
        } @else {
          « {{ action().working.title.fr ?? 'Sans titre' }} » disparaît du site, en français et en
          arabe. Ses photos restent dans la médiathèque. Pour la retirer sans la perdre,
          {{ wide() ? 'repassez-la plutôt en brouillon' : 'dépubliez-la plutôt' }}.
        }
      </p>
      <p class="mt-3 hidden text-[13px] text-gray lg:block">
        Réservé aux administrateurs. L’action est inscrite au journal.
      </p>
    </bo-confirm-dialog>
  `,
})
export class ActionDeleteDialog {
  private readonly service = inject(ActionsService);
  private readonly dialog = viewChild.required<BoConfirmDialog>('dialog');

  readonly action = input.required<ActionAdmin>();
  readonly deleted = output<void>();
  readonly failed = output<string>();
  protected readonly busy = signal(false);
  protected readonly wide = wideScreen();

  open(): void {
    this.dialog().open();
  }

  protected async delete(): Promise<void> {
    this.busy.set(true);
    try {
      await this.service.delete(this.action().id);
      this.dialog().close();
      this.service.notifyChange();
      this.deleted.emit();
    } catch (e) {
      this.dialog().close();
      this.failed.emit(messageError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
