---
description: "Tâches de la SPEC 001.3 — Utilisateurs et rôles"
---

# Tasks: Utilisateurs et rôles (SPEC 001.3)

**Input**: `specs/001.3-utilisateurs-roles/` (plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md)
**Tests**: obligatoires (règle projet : un test par scénario d'acceptation ; 401/403 sur toute nouvelle route ;
Playwright mobile 390 px ET desktop 1440 px).
**Existant** : l'API (`api/src/main/java/mr/cjd/site/auth`) et l'écran (`web/projects/admin/src/app/pages/settings/users`) viennent de la SPEC 001 ; on les **étend**, on ne duplique rien.
Libellés : suivre la convention déjà en place dans l'écran (`web/projects/admin/src/app/pages/settings/users/users.html`) et les textes des planches
`BO-PC-Utilisateurs` / `BO-Mobile-Utilisateurs`.

## Phase 1: Setup

- [X] T001 Relire l'existant et noter les écarts avec les planches : `api/src/main/java/mr/cjd/site/auth/web/UsersAdminController.java`, `api/src/main/java/mr/cjd/site/auth/domain/UserManagementService.java`, `web/projects/admin/src/app/pages/settings/users/users.ts`, `web/projects/admin/src/app/pages/settings/users/users.html`, `web/projects/admin/src/app/pages/more/more.html`, `web/projects/admin/src/app/layout/navigation.ts` (aucune écriture ; base des tâches suivantes)

## Phase 2: Foundational (bloquant)

- [X] T002 Ajouter `invitationExpired: boolean` à `UserDto` (« vrai si INVITED sans invitation valable ») dans `api/src/main/java/mr/cjd/site/auth/web/dto/UserDto.java` et le type correspondant dans `web/projects/admin/src/app/pages/settings/users/users.models.ts`
- [X] T003 Ajouter dans `api/src/main/java/mr/cjd/site/auth/infra/LoginTokenRepository.java` une requête groupée renvoyant les `userId` ayant un jeton `INVITATION` non utilisé et non expiré (`usedAt is null and expiresAt > :now`), puis calculer `invitationExpired` dans `UserManagementService.list()` sans requête par compte (research.md R4)

## Phase 3: User Story 1 — Voir et filtrer les comptes (P1) 🎯 MVP

**Goal**: page « Utilisateurs et rôles » avec onglets, liste et filtres. **Independent Test**: 3 comptes (actif, invité, désactivé) ; colonnes visibles ; filtres par rôle et « Invitations » ; refus pour éditeur/trésorier.

- [X] T004 [P] [US1] Test d'intégration : la liste expose `invitationExpired` (vrai après expiration simulée via l'horloge, faux sinon) dans `api/src/test/java/mr/cjd/site/auth/AccountManagementTests.java`
- [X] T005 [P] [US1] Test Vitest : colonnes Personne/Rôle/Statut/Connexion/Dernière activité/Action, pastilles de statut (Actif, Invitation envoyée + mention « expirée », Désactivé), filtres Tous/Administrateurs/Éditeurs/Trésoriers/Invitations, message « aucun compte » si filtre vide, dans `web/projects/admin/src/app/pages/settings/users/users.spec.ts`
- [X] T006 [US1] Refondre l'en-tête de `web/projects/admin/src/app/pages/settings/users/users.html` / `web/projects/admin/src/app/pages/settings/users/users.ts` : titre « Utilisateurs et rôles », sous-titre « Comptes du backoffice · réservé aux administrateurs », `tablist` « Comptes (n) » / « Rôles et permissions », bouton « Inviter un membre »
- [X] T007 [US1] Implémenter les filtres (signal, côté client, groupe `aria-pressed`) et la liste : tableau desktop (≥ 1024 px), lignes `.row` mobile (initiales, nom, rôle, statut, méthode · dernière activité), mention « expirée », état vide, bandeau « {n} administrateur actif · il doit toujours en rester au moins un. » dans `web/projects/admin/src/app/pages/settings/users/users.html` / `web/projects/admin/src/app/pages/settings/users/users.ts`
- [X] T008 [US1] Vérifier/ajouter l'entrée « Utilisateurs et rôles » réservée à l'administrateur dans l'écran Plus mobile `web/projects/admin/src/app/pages/more/more.html` et dans le menu Réglages `web/projects/admin/src/app/layout/navigation.ts` ; la page Paramètres garde seulement son lien (`web/projects/admin/src/app/pages/settings/settings.html`)
- [X] T009 [P] [US1] Test : l'entrée de menu est absente pour EDITOR et TREASURER et la route `/settings/users` est refusée, dans `web/projects/admin/src/app/layout/navigation.service.spec.ts`

## Phase 4: User Story 2 — Inviter un membre du bureau (P1)

**Goal**: panneau « Inviter un membre ». **Independent Test**: inviter un éditeur → e-mail Mailpit, lien 7 jours, statut Invitation envoyée.

- [X] T010 [P] [US2] Tests d'intégration (existants à compléter si manquants) : invitation 201 + e-mail, 409 adresse déjà utilisée, lien refusé après 7 jours, ancien lien refusé après un renvoi, dans `api/src/test/java/mr/cjd/site/auth/InvitationTests.java`
- [X] T011 [P] [US2] Test Vitest du panneau d'invitation (champs Nom, E-mail avec aide « Le lien d'invitation est valable 7 jours. », `radiogroup` des 3 rôles avec descriptions, erreur 409 affichée, compte ajouté en tête avec statut Invitation envoyée) dans `web/projects/admin/src/app/pages/settings/users/users.spec.ts`
- [X] T012 [US2] Implémenter le panneau « Inviter un membre » (aside desktop, plein écran mobile) avec la mention « Pas d'inscription libre : un compte se crée uniquement par invitation d'un administrateur. » dans `web/projects/admin/src/app/pages/settings/users/users.html` / `web/projects/admin/src/app/pages/settings/users/users.ts` ; appel `POST /api/admin/users` via `web/projects/admin/src/app/pages/settings/users/users.service.ts`

## Phase 5: User Story 3 — Gérer un compte (P1)

**Goal**: panneau « Gérer le compte » + fermeture des sessions. **Independent Test**: changer le rôle d'un éditeur, fermer ses sessions, le désactiver puis le réactiver ; tentatives sur le seul administrateur refusées.

- [X] T013 [P] [US3] Tests d'intégration de `DELETE /api/admin/users/{id}/sessions` : 204 et sessions fermées (requête suivante de la cible → 401), 404 compte inconnu, 401 sans session, 403 pour EDITOR et TREASURER, entrée `SESSIONS_REVOKED` au journal, dans `api/src/test/java/mr/cjd/site/auth/AccountManagementTests.java` et `api/src/test/java/mr/cjd/site/auth/AuthorizationsTests.java`
- [X] T014 [P] [US3] Tests d'intégration des cas clarifiés : désactiver un compte invité invalide son lien ; réactivé il redevient INVITED ; un administrateur non unique peut se désactiver (sa session se ferme) ; dernier administrateur → 409 sur rôle et désactivation ; un changement de rôle ferme les sessions de la cible ; une entrée au journal pour chaque action (`USER_INVITED`, `INVITATION_RESENT`, `ROLE_CHANGED`, `ACCOUNT_DISABLED`, `ACCOUNT_REACTIVATED`), dans `api/src/test/java/mr/cjd/site/auth/AccountManagementTests.java`
- [X] T015 [US3] Ajouter `UserManagementService.revokeSessions(UUID actor, UUID id)` (404 si inconnu, `RevocationSessions.revokeAll`, événement `ActivityPerformed` action `SESSIONS_REVOKED` libellé « Sessions fermées ») dans `api/src/main/java/mr/cjd/site/auth/domain/UserManagementService.java`
- [X] T016 [US3] Exposer `@DeleteMapping("/{id}/sessions")` 204 dans `api/src/main/java/mr/cjd/site/auth/web/UsersAdminController.java` (protégé par le `hasRole('ADMIN')` de la classe) ; méthode `revokeSessions(id)` dans `web/projects/admin/src/app/pages/settings/users/users.service.ts`
- [X] T017 [P] [US3] Test Vitest du panneau « Gérer le compte » : radios de rôle + « Enregistrer le rôle », boutons Accès (Renvoyer l'invitation seulement si INVITED, Fermer toutes ses sessions, Désactiver / Réactiver selon le statut), radios et désactivation bloquées pour le seul administrateur actif avec le message de la planche, redirection vers la connexion si l'acteur ferme ses propres sessions ou se désactive, dans `web/projects/admin/src/app/pages/settings/users/users.spec.ts`
- [X] T018 [US3] Implémenter le panneau « Gérer le compte » (aside desktop à droite de la liste, plein écran mobile, bouton Fermer) en remplacement du panneau déroulant actuel dans `web/projects/admin/src/app/pages/settings/users/users.html` / `web/projects/admin/src/app/pages/settings/users/users.ts` ; message de confirmation `role="status"` après chaque action

## Phase 6: User Story 4 — Matrice des rôles (P2)

**Goal**: onglet « Rôles et permissions » en lecture seule. **Independent Test**: 12 lignes × 3 rôles, cohérentes avec l'API.

- [X] T019 [P] [US4] Créer `web/projects/admin/src/app/pages/settings/users/role-permissions.ts` : liste ordonnée `{ label, admin, editor, treasurer }` de 12 lignes (research.md R3, validé) : Contenu du site (actions, actualités, bureau, partenaires) A/É ; Accroche et constat de la page d'accueil A ; Supprimer un contenu A ; Messages du formulaire A/É ; Caisse : saisir recettes et dépenses A/T ; Caisse : valider une dépense A ; Cotisations et cartes de membre A/T ; Révoquer une carte de membre A ; Rapports et exports financiers A/T ; Paramètres du site A ; Utilisateurs et rôles A ; Journal d'activité complet A
- [X] T020 [US4] Afficher l'onglet : titre « Permissions par rôle », aide « Rôles fixes en V1 : on choisit le rôle d'une personne, pas ses permissions une à une. », tableau (desktop) / liste (mobile), cellules `role="img"` avec `aria-label` « Autorisé » / « Non autorisé », dans `web/projects/admin/src/app/pages/settings/users/users.html`
- [X] T021 [P] [US4] Test Vitest de la matrice (12 lignes, 3 colonnes, libellés accessibles) dans `web/projects/admin/src/app/pages/settings/users/users.spec.ts`
- [X] T022 [P] [US4] Test d'intégration garde-fou : pour chaque ligne de la matrice, un appel représentatif renvoie 403 aux rôles marqués « non » (routes réelles relevées dans les contrôleurs : accroche et constat pour EDITOR, actualités pour TREASURER, caisse pour EDITOR) dans `api/src/test/java/mr/cjd/site/auth/AuthorizationsTests.java`

## Phase 7: Polish & transverse

- [X] T023 [P] Playwright mobile (390 px) ET desktop (1440 px) : invitation, gestion d'un compte, dernier administrateur, onglet matrice, aucun défilement horizontal 360–1920 px, dans `web/e2e/users.spec.ts` (mettre à jour `web/projects/admin/src/app/pages/settings/users/users.desktop.spec.ts` si redondant) — exécuté : 18/18 verts (mobile, desktop, largeurs ; API locale sur 8090)
- [X] T024 Mettre à jour `specs/001-auth-utilisateurs/` si besoin (lien vers 001.3) et ajouter à `docs/glossary.md` le terme « Fermer les sessions » → `revokeSessions` / `SESSIONS_REVOKED`
- [X] T025 `cd api && ./mvnw spotless:apply && ./mvnw verify` ; `cd web && npm run build && npm test` ; `node --test '.claude/hooks/tests/*.test.mjs'`
- [X] T026 Revues : `revue-spec`, `revue-securite`, `revue-a11y-rtl`, puis `verification-maquette` (mode A, consultative) ; corriger les points bloquants ; dérouler `quickstart.md`

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 (MVP) ; US2, US3, US4 dépendent de US1 (même écran) mais pas entre elles côté API.
- T015 → T016 → T018 ; T002/T003 avant T004/T007 ; T019 avant T020.
- Polish après toutes les stories.

## Parallel Opportunities

- Tests API `[P]` (T004, T010, T013, T014, T022) en parallèle des tests Vitest (T005, T011, T017, T021).
- T019 (matrice) dès la phase 2.
- Exemple US3 : lancer T013 et T014 ensemble, puis T015/T016, pendant que T017 est écrit.

## Implementation Strategy

MVP = Phases 1–3 (liste + filtres + accès). Puis US3 (sécurité : fermeture des sessions), US2, US4, Polish.
Commit par groupe cohérent : `feat(001.3): …`.
