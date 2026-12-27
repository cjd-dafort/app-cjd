import { CanDeactivateFn } from '@angular/router';

/** Écran qui peut contenir une saisie non enregistrée. */
export interface Leavable {
  /** Vrai si l'on peut quitter l'écran ; une promesse quand il faut d'abord demander. */
  canLeave(): boolean | Promise<boolean>;
}

/** Garde de sortie d'un éditeur (SPEC 006.3, FR-008) : liens, menu et retour du navigateur passent tous par elle. */
export const leaveGuard: CanDeactivateFn<Leavable> = (screen) => screen.canLeave();
