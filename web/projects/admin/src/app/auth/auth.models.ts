/** Types alignés sur specs/001-auth-utilisateurs/contracts/auth-api.yaml. */
export type Role = 'ADMIN' | 'EDITEUR';

export interface Moi {
  id: string;
  nom: string;
  initiales: string;
  role: Role;
  aMotDePasse: boolean;
}

export type Destination = 'TABLEAU_DE_BORD' | 'MOT_DE_PASSE';

export interface ConnexionReussie {
  utilisateur: Moi;
  destination: Destination;
}

/** Corps d'erreur RFC 9457 renvoyé par l'API. */
export interface Probleme {
  status?: number;
  title?: string;
  detail?: string;
  erreurs?: { champ: string; message: string }[];
}
