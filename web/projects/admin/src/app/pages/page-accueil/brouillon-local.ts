import { ContenuAccroche } from './accroche.models';

/** Clé du brouillon local de l'accroche (R-13). */
export const CLE_BROUILLON_LOCAL = 'cjd.accroche.brouillon';

/** Saisie en cours, gardée dans le navigateur pour survivre à une coupure réseau ou à un rechargement. */
export interface BrouillonLocal {
  /** Version serveur sur laquelle la saisie a été commencée. */
  version: number;
  saisie: ContenuAccroche;
}

/**
 * Sauvegarde de la saisie dans `sessionStorage` (jamais `localStorage` : il persisterait entre comptes sur un téléphone
 * partagé). Toutes les opérations sont protégées : un stockage indisponible (navigation privée, données bloquées) ne
 * casse jamais l'écran.
 */
export const brouillonLocal = {
  sauvegarder(brouillon: BrouillonLocal): void {
    try {
      sessionStorage.setItem(CLE_BROUILLON_LOCAL, JSON.stringify(brouillon));
    } catch {
      /* stockage indisponible : on continue sans */
    }
  },

  lire(): BrouillonLocal | null {
    try {
      const brut = sessionStorage.getItem(CLE_BROUILLON_LOCAL);
      if (!brut) {
        return null;
      }
      const lu = JSON.parse(brut) as Partial<BrouillonLocal> | null;
      return lu && typeof lu.version === 'number' && lu.saisie && typeof lu.saisie === 'object'
        ? (lu as BrouillonLocal)
        : null;
    } catch {
      return null;
    }
  },

  effacer(): void {
    try {
      sessionStorage.removeItem(CLE_BROUILLON_LOCAL);
    } catch {
      /* rien à effacer */
    }
  },
};
