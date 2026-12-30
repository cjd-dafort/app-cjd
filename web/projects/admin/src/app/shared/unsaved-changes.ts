import { Component, DestroyRef, effect, inject, viewChild } from '@angular/core';
import {
  CanActivateChildFn,
  CanDeactivateFn,
  RedirectCommand,
  ResolveFn,
  Router,
} from '@angular/router';
import { SessionService } from '../auth/session.service';
import { BoConfirmDialog } from './bo-confirm-dialog';
import { LeaveConfirm } from './leave-confirm';

export const UNSAVED_MESSAGE = 'Des modifications ne sont pas enregistrées.';

/** Écran dont la saisie se perdrait en le quittant (SPEC 011.3, US1). */
export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

export { LeaveConfirm };

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) => {
  const session = inject(SessionService);
  const confirm = inject(LeaveConfirm);
  return !component.hasUnsavedChanges() || !session.user() || confirm.ask();
};

export const unsavedChildGuard: CanActivateChildFn = () => {
  const session = inject(SessionService);
  const confirm = inject(LeaveConfirm);
  return !confirm.unsaved() || !session.user() || confirm.ask();
};

/**
 * Écran qui remplace sa fiche sans `router-outlet` : « Précédent » ou un lien vers une autre ligne ne déclenchent
 * aucune garde. À poser en `resolve`, avec `runGuardsAndResolvers: 'always'` : « Continuer » revient à l'adresse quittée.
 */
export const unsavedBeforeReplacing: ResolveFn<boolean> = (_route, state) => {
  const session = inject(SessionService);
  const confirm = inject(LeaveConfirm);
  const router = inject(Router);
  if (state.url === router.url || !confirm.unsaved() || !session.user()) {
    return true;
  }
  const current = router.parseUrl(router.url);
  return confirm.ask().then((leave) => leave || new RedirectCommand(current));
};

/** Fermeture ou rechargement de l'onglet : le navigateur pose sa propre question. À appeler dans un constructeur. */
export function warnBeforeUnload(dirty: () => boolean): void {
  const listener = (event: BeforeUnloadEvent) => {
    if (dirty()) {
      event.preventDefault();
    }
  };
  inject(LeaveConfirm).register(dirty);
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
