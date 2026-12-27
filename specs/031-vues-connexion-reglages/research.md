# Research: vues PC 031

## R1 — Source de la matrice des permissions
- **Decision**: catalogue Java dans `auth`, servi par `GET /api/admin/roles` ; `AuthorizationsTests` vérifie chaque case
  contre les droits réels. Le front supprime `role-permissions.ts`.
- **Rationale**: SPEC-001.4/FR-001. **Alternatives**: matrice statique (actuelle), déduction des filtres Spring
  (illisible).

## R2 — Liste des comptes
- **Decision**: `ui-data-list` ; recherche, tri et pagination calculés dans le navigateur sur la liste complète.
- **Rationale**: quelques dizaines de comptes au plus. **Alternatives**: pagination serveur (inutile).

## R3 — Exports
- **Decision**: `POST /api/admin/users/export.xlsx|pdf` et `/api/admin/roles/export.xlsx|pdf` avec `ListExport`, `ListWorkbook`,
  `ListPdf` ; inscrits au journal.
- **Rationale**: mécanisme commun de la SPEC 011.2.

## R4 — Fermeture groupée des sessions
- **Decision**: le front appelle `DELETE /api/admin/users/{id}/sessions` pour chaque compte coché, le sien en dernier.
- **Alternatives**: route groupée (nouvelle surface pour le même effet).

## R5 — « J'ai ouvert le lien »
- **Decision**: relit la session ; connecté → choix du mot de passe ; sinon message
  « Ouvrez le lien reçu par e-mail sur cet appareil. » `[À CONFIRMER]` (état non dessiné).

## R6 — Logo du panneau de connexion
- **Decision**: fichier statique `admin/public/logo-club.png`, copie de celui du site public.
- **Rationale**: la planche montre le logo ; un fichier statique s'affiche sans appel réseau avant la connexion.
- **Alternatives considered**: logo des paramètres publics (un appel de plus et un repli à prévoir).

## R7 — Libellés des paramètres
- **Decision**: les libellés nouveaux s'appliquent à partir de 1024 px ; le téléphone garde les siens.
