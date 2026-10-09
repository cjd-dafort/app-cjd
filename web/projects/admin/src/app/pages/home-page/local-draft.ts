import { HeroContent } from './hero.models';

/** Clé du brouillon local de l'accroche (R-13). */
export const KEY_DRAFT_LOCAL = 'cjd.hero.draft';

/** Saisie en cours, gardée dans le navigateur pour survivre à une coupure réseau ou à un rechargement. */
export interface DraftLocal {
  /** Version serveur sur laquelle la saisie a été commencée. */
  version: number;
  input: HeroContent;
}

/**
 * Sauvegarde de la saisie dans `sessionStorage` (jamais `localStorage` : il persisterait entre comptes sur un téléphone
 * partagé). Toutes les opérations sont protégées : un stockage indisponible (navigation privée, données bloquées) ne
 * casse jamais l'écran.
 */
export const draftLocal = {
  save(draft: DraftLocal): void {
    try {
      sessionStorage.setItem(KEY_DRAFT_LOCAL, JSON.stringify(draft));
    } catch {
      /* stockage indisponible : on continue sans */
    }
  },

  read(): DraftLocal | null {
    try {
      const raw = sessionStorage.getItem(KEY_DRAFT_LOCAL);
      if (!raw) {
        return null;
      }
      const read = JSON.parse(raw) as Partial<DraftLocal> | null;
      return read &&
        typeof read.version === 'number' &&
        read.input &&
        typeof read.input === 'object'
        ? (read as DraftLocal)
        : null;
    } catch {
      return null;
    }
  },

  erase(): void {
    try {
      sessionStorage.removeItem(KEY_DRAFT_LOCAL);
    } catch {
      /* rien à effacer */
    }
  },
};
