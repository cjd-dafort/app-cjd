import { Role } from '../../../auth/auth.models';

export type StatutUtilisateur = 'INVITE' | 'ACTIF' | 'DESACTIVE';

/** Ligne de la liste (contrat : GET /api/admin/utilisateurs). */
export interface Utilisateur {
  id: string;
  nom: string;
  initiales: string;
  email: string;
  role: Role;
  statut: StatutUtilisateur;
  methodeConnexion: 'LIEN' | 'MOT_DE_PASSE';
  derniereActivite: string | null;
}

export interface Invitation {
  nom: string;
  email: string;
  role: Role;
}
