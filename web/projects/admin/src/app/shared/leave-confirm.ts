import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/** La question « Continuer » / « Abandonner », et les saisies en cours qui la justifient. */
@Injectable({ providedIn: 'root' })
export class LeaveConfirm {
  readonly pending = signal(false);
  private answer: ((leave: boolean) => void) | null = null;
  private watched: (() => boolean) | null = null;
  private readonly screens = new Set<() => boolean>();

  /** Saisie d'un écran affiché : sert à la déconnexion. À appeler dans un constructeur. */
  register(dirty: () => boolean): void {
    this.screens.add(dirty);
    inject(DestroyRef).onDestroy(() => this.screens.delete(dirty));
  }

  unsavedAnywhere(): boolean {
    return [...this.screens].some((dirty) => dirty());
  }

  /**
   * Saisie d'un écran qu'une route enfant remplace : sa route ne se désactive pas, la garde ne peut donc pas le lui
   * demander. À appeler dans un constructeur.
   */
  watch(dirty: () => boolean): void {
    this.watched = dirty;
    inject(DestroyRef).onDestroy(() => {
      if (this.watched === dirty) {
        this.watched = null;
      }
    });
  }

  unsaved(): boolean {
    return this.watched?.() ?? false;
  }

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
