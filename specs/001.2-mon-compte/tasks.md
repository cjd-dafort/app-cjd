---
description: "Liste de tâches — Mon compte (SPEC 001.2)"
---

# Tasks: Mon compte (enfant de la SPEC 001)

**Input**: `specs/001.2-mon-compte/` (spec.md, plan.md, research.md, data-model.md, contracts/account-api.yaml, quickstart.md)
**Prerequisites**: SPEC 001 livrée (module `auth`, sessions Spring Session JDBC, page `password`).
**Tests**: obligatoires (constitution IX) : un test par scénario d'acceptation, E2E en mobile (390 px) ET desktop (1440 px), FR ET AR.
**Aucune migration Flyway, aucune nouvelle dépendance.**

## Format: `[ID] [P?] [Story] Description`

Chemins : `api/src/main/java/mr/cjd/site/auth/` (API), `web/projects/admin/src/app/` (front), `web/projects/admin/e2e/`.

## Phase 1: Setup

- [x] T001 Ajouter au glossaire « Mon compte = Account », « session = session », « appareil = device » (FR/AR) dans docs/glossary.md
- [x] T002 [P] Ajouter les clés Transloco `account.*` (identité, nom, mot de passe, sessions, erreurs, « Fermer les autres », « Se déconnecter », libellé appareil générique ; textes sans maquette marqués `[À CONFIRMER]`) dans les dictionnaires FR et AR de web/projects/admin/src/assets/i18n/ (fr.json, ar.json)

## Phase 2: Foundational (bloque la user story)

- [x] T003 Ajouter le champ `email` (additif, compatible N-1) au DTO `Me` et à `GET /api/auth/me` dans api/src/main/java/mr/cjd/site/auth/web/AuthController.java et web/dto/
- [x] T004 [P] Créer les DTO `ProfileUpdate` (`name` : strip, 1 à 100 caractères, non vide) et `SessionDto` (`id` opaque, `device`, `lastActivity`, `createdAt`, `current`) dans api/src/main/java/mr/cjd/site/auth/web/dto/
- [x] T005 [P] Ajouter les types de journal `PASSWORD_CHANGED` et `ACCOUNT_RENAMED` (réutilisation de `SESSIONS_REVOKED`) dans le journal d'activité du module `auth` (api/src/main/java/mr/cjd/site/auth/)
- [x] T006 [P] Créer l'analyseur léger de libellé appareil/navigateur (Chrome/Firefox/Safari/Edge ; Android/iOS/Windows/macOS/Linux ; repli générique) dans api/src/main/java/mr/cjd/site/auth/infra/DeviceLabel.java

**Checkpoint**: fondations prêtes.

## Phase 3: User Story 1 — Gérer mon mot de passe et mes sessions (P2) MVP

**Goal**: écran `/account` : identité, nom modifiable, mot de passe, sessions, déconnexion.
**Independent Test**: définir un mot de passe, voir les sessions, en fermer une, se déconnecter (quickstart.md).

### Tests (écrits d'abord, doivent échouer)

- [x] T007 [P] [US1] Test API scénario 1 : `GET /api/auth/me` renvoie nom, e-mail, rôle ; `GET /api/auth/me/sessions` ne liste que les sessions du compte, la courante marquée `current` (rôles ADMIN, EDITOR, TREASURER) dans api/src/test/java/mr/cjd/site/auth/AccountSessionsListTest.java
- [x] T008 [P] [US1] Test API scénario 2 + SC-003 : mot de passe >= 10 caractères enregistré, autres sessions fermées, courante ouverte ; < 10 refusé (400), jamais consigné au journal dans api/src/test/java/mr/cjd/site/auth/AccountPasswordTest.java
- [x] T009 [P] [US1] Test API scénario 3 + SC-002 : fermer une session (204, requête suivante de l'appareil refusée), `DELETE ?others=true`, session déjà fermée/inconnue/d'autrui 204 sans fuite, courante 409, `others` absent 400 dans api/src/test/java/mr/cjd/site/auth/AccountSessionsRevokeTest.java
- [x] T010 [P] [US1] Test API scénario 4 : la déconnexion détruit la session (`POST /api/auth/deconnexion`) dans api/src/test/java/mr/cjd/site/auth/AccountLogoutTest.java
- [x] T011 [P] [US1] Test API scénario 5 : `PATCH /api/auth/me` renomme (nom rogné) ; vide, espaces ou > 100 caractères refusés ; journal `ACCOUNT_RENAMED`, anciennes entrées inchangées dans api/src/test/java/mr/cjd/site/auth/AccountRenameTest.java
- [x] T012 [P] [US1] Test API FR-007/FR-010/SC-004 : 401 sans session et 403 sans jeton CSRF sur toutes les routes ; isolation entre deux comptes dans api/src/test/java/mr/cjd/site/auth/AccountSecurityTest.java
- [x] T013 [P] [US1] Tests Vitest : composant `account` (identité en lecture seule, erreurs de nom et de mot de passe, session courante sans bouton « Fermer ») et `account.service` dans web/projects/admin/src/app/pages/account/account.spec.ts
- [x] T014 [P] [US1] E2E Playwright scénarios 1 à 5 en mobile 390 px ET desktop 1440 px, FR ET AR (RTL), sans défilement horizontal 360-1920 px dans web/projects/admin/e2e/account.spec.ts
- [x] T015 [P] [US1] Test axe-core de `/account` en mobile et desktop, FR et AR dans web/projects/admin/e2e/account.a11y.spec.ts

### Implémentation API

- [x] T016 [US1] `ProfileService.rename(userId, name)` : `strip()`, 1 à 100 caractères, met à jour `updated_at`/`updated_by`, journal `ACCOUNT_RENAMED` dans api/src/main/java/mr/cjd/site/auth/domain/ProfileService.java
- [x] T017 [US1] `LoginService.changePassword` : journal `PASSWORD_CHANGED` (sans secret), 10 à 128 caractères, fermeture des autres sessions, courante conservée dans api/src/main/java/mr/cjd/site/auth/domain/LoginService.java
- [x] T018 [US1] `RevocationSessions.list(userId, currentId)` (identifiant opaque HMAC, `last_access_time`, `creation_time`, libellé via `DeviceLabel`) et `revokeOne(userId, sessionId)` (journal `SESSIONS_REVOKED`) dans api/src/main/java/mr/cjd/site/auth/infra/RevocationSessions.java
- [x] T019 [US1] Routes `PATCH /api/auth/me`, `GET /api/auth/me/sessions`, `DELETE /api/auth/me/sessions/{id}`, `DELETE /api/auth/me/sessions?others=true` (CSRF, 401, erreurs RFC 9457) dans api/src/main/java/mr/cjd/site/auth/web/AuthController.java (dépend de T016 à T018)
- [x] T020 [US1] Vérifier la conformité au contrat specs/001.2-mon-compte/contracts/account-api.yaml et `./mvnw spotless:apply verify` (Modulith verify inclus)

### Implémentation front

- [x] T021 [P] [US1] `AccountService` (me, rename, sessions, revokeOne, revokeOthers, changePassword, logout) dans web/projects/admin/src/app/pages/account/account.service.ts
- [x] T022 [P] [US1] Extraire le formulaire de mot de passe de la page `password` en composant partagé (sans dupliquer la logique) dans web/projects/admin/src/app/pages/password/
- [x] T023 [US1] Composant `account` : sections identité (lecture seule), nom modifiable, mot de passe, sessions (courante marquée, « Fermer », « Fermer les autres »), « Se déconnecter » ; mises en page mobile (`BO-Mobile-Compte`) et desktop (`BO-PC-Compte`) conformes aux maquettes, propriétés CSS logiques, zones tactiles 44 px, erreurs annoncées, focus géré dans web/projects/admin/src/app/pages/account/account.ts et account.html
- [x] T024 [US1] Route lazy `account` (`connectedGuard`, sans `roleGuard`) dans web/projects/admin/src/app/app.routes.ts
- [x] T025 [P] [US1] Entrée « Mon compte » dans l'écran Plus (mobile) dans web/projects/admin/src/app/pages/more/more.ts
- [x] T026 [P] [US1] Entrée dans le menu Réglages et avatar vers `/account` (desktop) dans web/projects/admin/src/app/layout/bo-sidebar.ts et navigation.service.ts
- [x] T027 [US1] Mettre à jour l'utilisateur courant après `PATCH` du nom (avatar, menus) dans web/projects/admin/src/app/auth/session.service.ts

**Checkpoint**: la story fonctionne seule, tests T007 à T015 au vert.

## Phase 4: Polish

- [ ] T028 Lighthouse « mobile 4G lente » ET « desktop » sur `/account` (LCP < 2,5 s, accessibilité >= 95), installabilité PWA inchangée
- [ ] T029 [P] `cd web && npm run build && npm test` ; `node --test '.claude/hooks/tests/*.test.mjs'`
- [ ] T030 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl`, puis `verification-maquette` (mode A, consultative : écarts soumis à l'utilisateur) ; corriger les points bloquants
- [ ] T031 Dérouler specs/001.2-mon-compte/quickstart.md (éditeur puis trésorier) et ouvrir la PR

## Dependencies & Execution Order

- Phase 1 puis Phase 2 (T003 à T006) puis Phase 3 puis Phase 4.
- Tests T007 à T015 avant l'implémentation ; T019 après T016 à T018 ; T023 après T021, T022, T002 ; T024 à T027 après T023.
- Parallèles : T002 ; T004/T005/T006 ; T007 à T015 ; T021/T022 ; T025/T026.

## Implementation Strategy

Une seule user story (P2) : Setup, Foundational, tests rouges, API puis front, E2E mobile et desktop, puis Polish. Commits par groupe cohérent (`feat(001.2): ...`).
