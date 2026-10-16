/** Types alignés sur specs/001-auth-utilisateurs/contracts/auth-api.yaml. */
export type Role = 'ADMIN' | 'EDITOR';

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
