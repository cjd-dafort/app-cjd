import { computed, Injectable, signal } from '@angular/core';

/**
 * État de l'API pendant le rendu d'UNE requête (service racine, donc recréé à chaque requête côté serveur). L'intercepteur
 * y note les lectures publiques qui ont échoué sans version en mémoire ; la page de maintenance s'affiche quand ni
 * l'accroche ni les paramètres n'ont pu être lus (FR-014).
 */
@Injectable({ providedIn: 'root' })
export class ApiHealth {
  private readonly failed = signal<readonly string[]>([]);

  readonly unavailable = computed(() => {
    const paths = this.failed();
    return paths.includes('/api/public/settings') && paths.includes('/api/public/hero');
  });

  markFailed(path: string): void {
    this.failed.update((list) => (list.includes(path) ? list : [...list, path]));
  }
}
