import {
  Component,
  DestroyRef,
  Injectable,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { SessionService } from '../auth/session.service';
import { BoConfirmDialog } from './bo-confirm-dialog';

export const UNSAVED_MESSAGE = 'Des modifications ne sont pas enregistrées.';

/** Écran dont la saisie se perdrait en le quittant (SPEC 011.3, US1). */
export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

/** Question « Continuer » / « Abandonner », posée par la garde de route et affichée par la coque. */
@Injectable({ providedIn: 'root' })
export class LeaveConfirm {
  readonly pending = signal(false);
  private answer: ((leave: boolean) => void) | null = null;

  ask(): Promise<boolean> {
    // Une seconde navigation pendant la question remplace la première.
    this.answer?.(false);
    this.pending.set(true);
    return new Promise((resolve) => (this.answer = resolve));
  }

  reply(leave: boolean): void {
    this.pending.set(false);
    this.answer?.(leave);
    this.answer = null;
  }
}

/** Session expirée : la redirection vers la connexion n'est pas retenue, rien ne pourrait plus être enregistré. */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) => {
  const session = inject(SessionService);
  const confirm = inject(LeaveConfirm);
  return !component.hasUnsavedChanges() || !session.user() || confirm.ask();
};

/** Fermeture ou rechargement de l'onglet : le navigateur pose sa propre question. À appeler dans un constructeur. */
export function warnBeforeUnload(dirty: () => boolean): void {
  const listener = (event: BeforeUnloadEvent) => {
    if (dirty()) {
      event.preventDefault();
    }
  };
  addEventListener('beforeunload', listener);
  inject(DestroyRef).onDestroy(() => removeEventListener('beforeunload', listener));
}

@Component({
  selector: 'bo-leave-dialog',
  imports: [BoConfirmDialog],
  template: `
    <bo-confirm-dialog
      dialogId="leave"
      heading="Quitter sans enregistrer ?"
      confirmLabel="Abandonner"
      confirmId="leave-discard"
      cancelLabel="Continuer"
      cancelId="leave-stay"
      tone="danger"
      [sheet]="true"
      (confirm)="discard()"
      (cancel)="stay()"
      (dismissed)="reply(false)"
      >{{ message }}</bo-confirm-dialog
    >
  `,
})
export class BoLeaveDialog {
  private readonly leave = inject(LeaveConfirm);
  private readonly dialog = viewChild.required(BoConfirmDialog);
  protected readonly message = UNSAVED_MESSAGE;

  constructor() {
    effect(() => {
      if (this.leave.pending()) {
        this.dialog().open();
      }
    });
  }

  protected stay(): void {
    this.dialog().dismiss();
  }

  protected discard(): void {
    this.dialog().close();
    this.reply(true);
  }

  protected reply(leave: boolean): void {
    this.leave.reply(leave);
  }
}
