/** Types alignés sur specs/001-auth-utilisateurs/contracts/auth-api.yaml. */
/** `TREASURER` : rôle de la SPEC 013 (caisse), sans accès aux contenus du site. */
export type Role = 'ADMIN' | 'EDITOR' | 'TREASURER';

export interface Me {
  id: string;
  name: string;
  initials: string;
  role: Role;
  hasPassword: boolean;
}

export type Destination = 'DASHBOARD' | 'PASSWORD';

export interface LoginSucceeded {
  user: Me;
  destination: Destination;
}

/** Corps d'erreur RFC 9457 renvoyé par l'API. */
export interface Problem {
  status?: number;
  title?: string;
  detail?: string;
  errors?: { field: string; message: string }[];
}
