import { Role } from '../../../auth/auth.models';

export type UserStatus = 'INVITED' | 'ACTIVE' | 'DISABLED';

/** Ligne de la liste (contrat : GET /api/admin/users). */
export interface User {
  id: string;
  name: string;
  initials: string;
  email: string;
  role: Role;
  status: UserStatus;
  loginMethod: 'LINK' | 'PASSWORD';
  lastActivity: string | null;
  /** Invité dont le lien de 7 jours a expiré (SPEC 001.3). */
  invitationExpired: boolean;
}

export interface Invitation {
  name: string;
  email: string;
  role: Role;
}

/** Une ligne de la matrice (contrat : GET /api/admin/roles). */
export interface RolePermission {
  key: string;
  label: string;
  admin: boolean;
  editor: boolean;
  treasurer: boolean;
}
