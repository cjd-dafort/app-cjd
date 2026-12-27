# Tasks: Vues PC — connexion, comptes et paramètres

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [contracts](contracts/users-roles-api.md)

Chemins front relatifs à `web/projects/admin/src/app`, API à `api/src/main/java/mr/cjd/site`. Chaque tâche de vue
compare la planche citée, écrit les tests Vitest de ses scénarios puis adapte l'écran ; le téléphone ne change pas.

## Phase 1 : US1 Connexion (P1) — BO-PC-Connexion

- [x] T001 [US1] Panneau : colonnes 5/6, logo public avec repli « CJD », « C.J.D / Backoffice », frise, texte 40 px dans `layout/bo-auth-shell.ts` et `bo-auth-shell.spec.ts`
- [x] T002 [US1] Titre 32 px, bouton or, « Saisissez une adresse e-mail valide. », texte d'envoi complété, bascule « Se connecter avec un mot de passe » dans `pages/login/login.{html,ts,spec.ts}`

## Phase 2 : US2 Mot de passe oublié (P1) — BO-PC-MotDePasse

- [x] T003 [US2] Étapes 1 et 2 dans le panneau de connexion sur PC, « J'ai ouvert le lien » (R5) dans `pages/forgot-password/`
- [x] T004 [US2] Étape 3 : solidité « {n} caractères · trop court / solide », écart en direct, bouton grisé, encadré des sessions, sans « Plus tard » sur PC dans `pages/password/`

## Phase 3 : US3 Comptes (P1) — BO-PC-Utilisateurs

- [x] T005 [US3] Test d'intégration puis `POST /api/admin/users/export.xlsx|pdf` (401, 403, xlsx, pdf, journal) : `auth/domain/UserExportService.java`, `auth/web/UsersAdminController.java`, `api/src/test/java/mr/cjd/site/auth/`
- [x] T006 [US3] Liste commune sur PC (onglets avec nombres, recherche « Nom », filtre « Statut », tri, pagination, sélection « Fermer les sessions », exports) : `pages/settings/users/users-desktop.{ts,html,spec.ts}`, `users.service.ts`
- [x] T007 [US3] Fiche (cartes de rôle, mention, détails, actions, confirmation de désactivation, saisie protégée), invitation, messages de la planche : mêmes fichiers

## Phase 4 : US4 Paramètres (P1) — BO-PC-Parametres

- [x] T008 [US4] Sur PC : sous-titre, ordre et libellés des groupes (R7), aides, logo, avertissement e-mail, message d'enregistrement, sans « Utilisateurs » ni badges de groupe : `pages/settings/{settings.html,settings.ts,fields.ts,settings.desktop.spec.ts}`

## Phase 5 : US5 Mon compte (P2) — BO-PC-Compte

- [x] T009 [US5] « Enregistrer » à côté du nom (grisé si vide ou inchangé), deux règles cochées, bouton grisé, « Fermer les autres » grisé, messages de la planche : `pages/account/`, `pages/password/password-form.{ts,html}`

## Phase 6 : US6 Rôles et permissions (P2) — BO-PC-Utilisateurs-Roles

- [x] T010 [US6] Tests (401, 403, 12 lignes contre les droits réels) puis `GET /api/admin/roles` et son export : `auth/domain/RolePermissionCatalog.java`, `auth/web/RolesAdminController.java`, `auth/infra/AdminAuthorizations.java`, `AuthorizationsTests.java`
- [x] T011 [US6] Matrice lue de l'API (PC et téléphone), onglets « Toutes / Éditeur / Trésorier », recherche « Permission », « Rôles fixes en V1 », export ; supprimer `role-permissions.ts` : `pages/settings/users/`

## Phase 7 : Finitions

- [x] T012 E2E des deux formats : `web/e2e/{magic-link,forgot-password,account,users,settings}.spec.ts`
- [x] T013 `./mvnw spotless:apply verify`, `npm run build && npm test`, E2E affectés, contrôle visuel
- [x] T014 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl`, `verification-maquette`, puis PR et CI

## Dependencies

T001 → T002, T003, T004. T005 → T006 → T007 → T011. T010 → T011. US4 et US5 sont indépendantes. T012 à T014 en
dernier. MVP : US1.
