import { Role } from '../../../auth/auth.models';

export type UserStatus = 'INVITED' | 'ACTIVE' | 'DISABLED';

/** Ligne de la liste (contrat : GET /api/admin/utilisateurs). */
export interface User {
  id: string;
  name: string;
  initials: string;
  email: string;
  role: Role;
  status: UserStatus;
  loginMethod: 'LINK' | 'PASSWORD';
  lastActivity: string | null;
}

export interface Invitation {
  name: string;
  email: string;
  role: Role;
}
