import { Role } from '../../../auth/auth.models';
import { User, UserStatus } from './users.models';

export const ROLE_ORDER: Role[] = ['ADMIN', 'EDITOR', 'TREASURER'];

export const ROLES: Record<
  Role,
  { label: string; short: string; desc: string; pill: string; desktopDesc?: string }
> = {
  ADMIN: {
    label: 'Administrateur',
    short: 'Admin',
    desc: 'Tout le backoffice : paramètres, comptes, suppression, validation des dépenses.',
    pill: 'bg-navy text-white',
  },
  EDITOR: {
    label: 'Éditeur',
    short: 'Éditeur',
    desc: 'Contenu du site (actions, actualités, bureau, partenaires) et messages.',
    pill: 'bg-blue-soft text-blue',
  },
  TREASURER: {
    label: 'Trésorier',
    short: 'Trésorier',
    desc: 'Caisse, cotisations, cartes de membre et rapports ; ne valide pas ses propres dépenses.',
    desktopDesc: 'Caisse, cotisations, cartes et rapports. Ne valide pas ses propres dépenses.',
    pill: 'bg-gold-soft text-gold-ink',
  },
};

export const STATUS_LABELS: Record<UserStatus, string> = {
  ACTIVE: 'Actif',
  INVITED: 'Invitation envoyée',
  DISABLED: 'Désactivé',
};

export const STATUS_CLASSES: Record<UserStatus, string> = {
  ACTIVE: 'bg-success-bg text-success',
  INVITED: 'bg-warning-bg text-warning',
  DISABLED: 'bg-neutral-bg text-gray',
};

/** Méthode de connexion, ou « Invitation envoyée » tant que l'invitation n'est pas ouverte (maquette). */
export function loginMethodLabel(user: User): string {
  if (user.status === 'INVITED') {
    return 'Invitation envoyée';
  }
  return user.loginMethod === 'PASSWORD' ? 'Mot de passe' : 'Lien par e-mail';
}
