import { Component, Injectable, inject, signal } from '@angular/core';
import { UiToast } from 'ui';
import { SidebarState } from '../layout/sidebar-state';

/** Durée pendant laquelle « Annuler » est proposé (SPEC 011.3, US3), et durée d'un message sans action. */
export const UNDO_DELAY = 8000;
export const NOTICE_DELAY = 3200;

/**
 * Message affiché par la coque, donc conservé d'un écran à l'autre. Un seul à la fois : le nouveau remplace l'ancien,
 * dont l'action reste acquise.
 */
@Injectable({ providedIn: 'root' })
export class UndoToast {
  readonly message = signal<string | null>(null);
  readonly undoable = signal(false);
  /** Échec à lire : le message reste jusqu'à sa fermeture. */
  readonly failed = signal(false);

  private undo: (() => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private endsAt = 0;
  private left = 0;
  private held = false;

  show(message: string, undo?: () => void): void {
    this.held = false;
    this.failed.set(false);
    this.undo = undo ?? null;
    this.message.set(message);
    this.undoable.set(!!undo);
    this.start(undo ? UNDO_DELAY : NOTICE_DELAY);
  }

  fail(message: string): void {
    this.close();
    this.message.set(message);
    this.failed.set(true);
  }

  /** L'action inverse ne part qu'une fois. */
  runUndo(): void {
    const undo = this.undo;
    this.close();
    undo?.();
  }

  /** Survol ou focus : le décompte à l'écran s'arrête ; la limite du serveur, elle, ne bouge pas. */
  hold(held: boolean): void {
    if (held === this.held || !this.message() || this.failed()) {
      return;
    }
    this.held = held;
    if (held) {
      clearTimeout(this.timer);
      this.left = Math.max(0, this.endsAt - Date.now());
    } else {
      this.start(this.left);
    }
  }

  close(): void {
    clearTimeout(this.timer);
    this.held = false;
    this.undo = null;
    this.message.set(null);
    this.undoable.set(false);
    this.failed.set(false);
  }

  private start(delay: number): void {
    clearTimeout(this.timer);
    this.endsAt = Date.now() + delay;
    this.timer = setTimeout(() => this.close(), delay);
  }
}

/**
 * Au téléphone, au-dessus de la barre d'onglets et d'une barre d'actions (« Refuser » / « Valider » restent
 * atteignables pendant le message) ; sur ordinateur, centré au-dessus de la pagination.
 */
/** Le bouton du message disparaît avec lui : le focus ne doit pas rester sur la page (US4). */
export function restoreFocus(): void {
  setTimeout(() => {
    if (document.activeElement !== document.body) {
      return;
    }
    for (const selector of [
      '#list-detail-title',
      '#detail-title',
      'ui-data-list > section',
      '#content',
    ]) {
      const target = document.querySelector<HTMLElement>(selector);
      if (target) {
        target.focus();
        return;
      }
    }
  });
}

@Component({
  selector: 'bo-toast-host',
  imports: [UiToast],
  host: {
    class:
      'pointer-events-none fixed inset-x-2 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+5.25rem)] z-40 lg:end-0 lg:bottom-19',
    // Centré sur la zone principale, à droite du menu (BO-PC-Validation).
    '[class]': "sidebar.collapsed() ? 'lg:start-[72px]' : 'lg:start-[264px]'",
  },
  template: `
    <ui-toast
      [message]="toast.message()"
      [actionLabel]="toast.undoable() ? 'Annuler' : toast.failed() ? 'Fermer' : null"
      (action)="act()"
      (hold)="toast.hold($event)"
    />
  `,
})
export class BoToastHost {
  protected readonly toast = inject(UndoToast);
  protected readonly sidebar = inject(SidebarState);

  protected act(): void {
    this.toast.runUndo();
    restoreFocus();
  }
}
