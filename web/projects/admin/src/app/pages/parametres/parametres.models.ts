/** Types alignés sur specs/002-parametres-site/contracts/parametres-api.yaml. */
export type GroupeParametre = 'DONS' | 'CONTACT' | 'ASSOCIATION' | 'RESEAUX';
export type TypeParametre = 'TELEPHONE' | 'EMAIL' | 'URL' | 'TEXTE' | 'DATE' | 'IMAGE';

export interface ParametreAdmin {
  cle: string;
  type: TypeParametre;
  obligatoire: boolean;
  sensible: boolean;
  valeur: string | null;
  affichage: string | null;
  repere: string;
  aCompleter: boolean;
  modifiePar: string | null;
  modifieLe: string | null;
}

export interface GroupeAdmin {
  groupe: GroupeParametre;
  parametres: ParametreAdmin[];
}

export interface ParametresAdmin {
  groupes: GroupeAdmin[];
  champsACompleter: number;
}

export interface Avertissement {
  champ: string;
  message: string;
}

export interface ResultatEnregistrement {
  parametres: ParametreAdmin[];
  champsACompleter: number;
  avertissements: Avertissement[];
}

/** Valeurs à enregistrer, par clé ; une chaîne vide vide le paramètre. */
export type LotValeurs = Record<string, string>;
