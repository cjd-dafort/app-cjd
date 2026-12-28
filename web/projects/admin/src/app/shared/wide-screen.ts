import { DestroyRef, Signal, inject, signal } from '@angular/core';

/**
 * Vrai à partir de 1024 px (planches `BO-PC-*`). Ne sert qu'à ce qui n'est pas du CSS : un texte, un état de bouton ou
 * un bloc propre à un format. À appeler dans un contexte d'injection.
 */
export function wideScreen(): Signal<boolean> {
  const wide = signal(false);
  if (typeof matchMedia === 'function') {
    const query = matchMedia('(min-width: 64rem)');
    wide.set(query.matches);
    const listener = (event: { matches: boolean }) => wide.set(event.matches);
    query.addEventListener('change', listener);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', listener));
  }
  return wide.asReadonly();
}
