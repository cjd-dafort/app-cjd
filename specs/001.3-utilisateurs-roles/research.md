# Research: Utilisateurs et rôles (SPEC 001.3)

## R1 — Route de l'écran
- **Decision**: garder `/settings/users` (route existante, page à part entière, lien déjà présent dans les
  Paramètres et le menu de navigation).
- **Rationale**: le plan-input propose `/admin/utilisateurs` ; en anglais (ADR-0008) cela donnerait `/users`. La
  route actuelle respecte déjà FR-001 (page autonome, rangée sous Réglages) et évite de casser liens et tests.
- **Alternatives**: `/users` (renommage sans gain fonctionnel).

## R2 — Fermer toutes les sessions
- **Decision**: `DELETE /api/admin/users/{id}/sessions` → `RevocationSessions.revokeAll(id)` + événement de
  journal `SESSIONS_REVOKED`. Si l'acteur est la cible, la réponse est 204 et le front renvoie vers la connexion.
- **Rationale**: réutilise le mécanisme déjà employé à la désactivation et au changement de rôle.
- **Alternatives**: `PATCH` avec un champ `revokeSessions` (mélange état et action).

## R3 — Contenu de la matrice des permissions (écart maquette)
- **Decision**: matrice statique côté front, reprise des 11 lignes de la maquette, **corrigée** pour refléter les
  droits réels de l'API (FR-010, US4.2) : l'accroche (Hero) et le constat (Findings) sont réservés à
  l'administrateur dans l'API, alors que la maquette les range dans « Contenu du site » ouvert à l'éditeur.
  Proposition : ligne « Contenu du site (actions, actualités, bureau, partenaires) » (Admin, Éditeur) + ligne
  « Accroche et constat de la page d'accueil » (Admin). **Validé par l'utilisateur le 2026-12-18** : la matrice
  compte donc 12 lignes. Ligne « Supprimer un contenu » précisée à l'implémentation : l'éditeur peut
  supprimer un brouillon d'actualité (SPEC 010), le libellé le dit.
- **Rationale**: la spec exige que la matrice dise vrai ; changer les droits de l'API serait hors périmètre.
- **Alternatives**: ouvrir Hero/Findings aux éditeurs (change la sécurité, hors spec) ; recopier la maquette telle
  quelle (matrice fausse).

## R4 — Invitation expirée
- **Decision**: `UserDto.invitationExpired = status == INVITED && aucun jeton INVITATION non utilisé et non expiré`.
  Calcul en une requête groupée pour la liste (pas de N+1).
- **Rationale**: clarification 2026-12-18 ; aucune colonne nouvelle.

## R5 — Filtres et onglets
- **Decision**: filtrage côté client (liste courte) ; onglet et filtre non persistés.
