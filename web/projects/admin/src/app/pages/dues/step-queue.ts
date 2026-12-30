import { computed, signal } from '@angular/core';

export type DueStep = 'pay' | 'remind';

export const NO_PHONE_IN_SELECTION = 'Aucun numéro de téléphone pour les retards de la sélection';

/** Étape ouverte dans un panneau, sur un membre ou sur une sélection traitée à la suite (SPEC 014.4, US3). */
export class StepQueue {
  private readonly state = signal<{ step: DueStep; ids: string[]; index: number } | null>(null);

  readonly step = computed(() => this.state()?.step ?? null);
  readonly current = computed(() => {
    const state = this.state();
    return state ? state.ids[state.index] : null;
  });
  /** « Membre 1 sur 3 » ; rien pour un seul membre. */
  readonly position = computed(() => {
    const state = this.state();
    return state && state.ids.length > 1
      ? `Membre ${state.index + 1} sur ${state.ids.length}`
      : null;
  });

  start(step: DueStep, ids: string[]): void {
    this.state.set(ids.length ? { step, ids, index: 0 } : null);
  }

  /** Membre suivant, ou `null` : la file est alors terminée. */
  next(): string | null {
    const state = this.state();
    if (!state || state.index + 1 >= state.ids.length) {
      this.stop();
      return null;
    }
    this.state.set({ ...state, index: state.index + 1 });
    return this.current();
  }

  /** Changement de membre refusé (saisie protégée) : la file revient d'un cran. */
  back(): void {
    this.state.update((s) => (s && s.index > 0 ? { ...s, index: s.index - 1 } : s));
  }

  stop(): void {
    this.state.set(null);
  }
}
