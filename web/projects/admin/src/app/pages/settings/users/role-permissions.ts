/** Une ligne de la matrice « Rôles et permissions » (SPEC 001.3, FR-010) : lecture seule. */
export interface RolePermission {
  label: string;
  admin: boolean;
  editor: boolean;
  treasurer: boolean;
}

/**
 * Droits réellement appliqués par l'API (vérifiés par `AuthorizationsTests.permissionMatrixMatchesEnforcedRights`).
 * Écart validé avec la maquette (research.md R3) : l'accroche et le constat, réservés à l'administrateur, ont leur
 * propre ligne.
 */
export const ROLE_PERMISSIONS: readonly RolePermission[] = [
  {
    label: 'Contenu du site (actions, actualités, bureau, partenaires)',
    admin: true,
    editor: true,
    treasurer: false,
  },
  {
    label: 'Accroche et constat de la page d’accueil',
    admin: true,
    editor: false,
    treasurer: false,
  },
  {
    label: 'Supprimer un contenu (l’éditeur peut supprimer un brouillon d’actualité)',
    admin: true,
    editor: false,
    treasurer: false,
  },
  { label: 'Messages du formulaire', admin: true, editor: true, treasurer: false },
  { label: 'Caisse : saisir recettes et dépenses', admin: true, editor: false, treasurer: true },
  { label: 'Caisse : valider une dépense', admin: true, editor: false, treasurer: false },
  { label: 'Cotisations et cartes de membre', admin: true, editor: false, treasurer: true },
  { label: 'Révoquer une carte de membre', admin: true, editor: false, treasurer: false },
  { label: 'Rapports et exports financiers', admin: true, editor: false, treasurer: true },
  { label: 'Paramètres du site', admin: true, editor: false, treasurer: false },
  { label: 'Utilisateurs et rôles', admin: true, editor: false, treasurer: false },
  { label: 'Journal d’activité complet', admin: true, editor: false, treasurer: false },
];
