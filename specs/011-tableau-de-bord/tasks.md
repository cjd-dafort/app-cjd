# Tasks: Tableau de bord et journal d'activité

**Input**: `specs/011-tableau-de-bord/` (spec.md, plan.md, research.md, data-model.md, contracts/dashboard-api.yaml)

**Tests** : requis. Écrire chaque test avant son implémentation et le voir échouer.

Noms réels des tests : `DashboardTests` (T007 à T009, T015), `DashboardFinanceTests`, `DashboardLateDuesTests` (finance, rôles), `AuditLogTests` (T019, T020) ; front : `dashboard.spec.ts`, `todo-links.spec.ts`, `activity-page.spec.ts`, `activity-feed.spec.ts`, `relative-date.spec.ts`.

Réécrit le 2026-12-11 : le journal (`audit_log`, `ActivityPerformed`) existe et chaque module l'alimente déjà ; les anciennes tâches « créer la table » et « brancher les modules » sont sans objet (research R-01).

## Format : `[ID] [P?] [Story] Description`

---

## Phase 1 : Setup

- [x] T001 Glossaire : « À faire » → `Todo`, « Journal d'activité » → `AuditLog` (écran `activity`) dans `docs/glossary.md`
- [x] T002 Migration `api/src/main/resources/db/migration/V011__audit_log.sql` (index auteur et type, R-06)

## Phase 2 : Fondations (interfaces publiques des modules)

- [x] T003 [P] `content.api.ContentTodoApi` + `ContentTodoService` : AR manquant (actions, actualités en ligne, qui sommes-nous), brouillons (actions, actualités, accroche, constat), actions de l'année en cours ; test `ContentTodoTests`
- [x] T004 [P] `MessagesApi.recent(limit)` ; `SettingsApi.labelsToComplete()` ; tests
- [x] T005 [P] `cashbook.api.CashTodoApi` (en attente : nombre et montant ; rejetées) et `members.api.DuesTodoApi` (en retard sur l'exercice courant) ; tests
- [x] T006 `ModulesTests` vert (dashboard ne dépend que d'interfaces `api`)

## Phase 3 : US1 — Voir ce qui demande mon attention (P1)

### Tests US1

- [x] T007 [P] [US1] `DashboardTodoTests` : 3 messages nouveaux et 1 actualité publiée sans AR complet → 4 au total, 2 éléments (scénario 1)
- [x] T008 [P] [US1] `DashboardRoleTests` : Éditeur sans paramètres, constat ni finance ; Trésorier finance seule, sans actions ni messages (scénarios 2 et 3, SC-003) ; 401 sans session
- [x] T009 [P] [US1] Liste vide → `todo: []` (scénario 4) ; front « Tout est à jour »
- [x] T010 [P] [US1] E2E `web/e2e/dashboard.spec.ts` mobile et desktop (écrit ; non exécuté : `[À CONFIRMER]`, pile de développement indisponible)

### Implémentation US1

- [x] T011 [US1] `dashboard.domain.DashboardService` : agrégation et filtrage par rôle (FR-001, R-04)
- [x] T012 [US1] `GET /api/admin/dashboard` (FR-005) ; `CountersController` inchangé
- [x] T013 [US1] Écran `pages/dashboard` (remplace `pages/home`) : salutation, compte, liste « À faire » (mobile : ligne entière en lien ; desktop : bouton d'action), actions de l'année et messages récents (desktop, FR-002) ; liens `todo-links.ts` (R-03, FR-007)
- [x] T014 [US1] Caisse et cotisations : filtre de statut lu dans l'adresse (`?status=`) pour les liens « À faire »

## Phase 4 : US2 — Suivre l'activité (P2)

- [x] T015 [P] [US2] `DashboardActivityTests` : 10 dernières, de la plus récente à la plus ancienne ; portée par rôle ; sans `LOGIN` (FR-006)
- [x] T016 [P] [US2] `relativeDate` dans `ui` (FR-004) + tests ; composant `ui-activity-feed` + test axe
- [x] T017 [US2] Fil d'activité sur l'accueil (« Dernières modifications » mobile, « Activité de l'équipe » desktop) ; « Aucune activité récente »

## Phase 5 : US3 — Raccourcis (P2)

- [x] T018 [US3] « Nouvelle action » (`/actions/new`) et « Actualité » (`/news/new`) sur mobile, « Nouvelle action » dans l'en-tête desktop ; masqués pour le trésorier ; test

## Phase 6 : Journal et conservation (FR-003)

- [x] T019 `GET /api/admin/audit-log` et `/authors` (ADMIN) ; tests filtres, pagination, 403 éditeur
- [x] T020 `AuditLogRetention` : purge quotidienne 24 mois / finance 10 ans ; test à horloge fixe
- [x] T021 Écran `pages/activity` (administrateur, Réglages) : filtres période et auteur, pagination ; entrée de navigation ; tests

## Phase 7 : Polish

- [x] T022 `./mvnw verify`, `npm run build && npm test` verts ; E2E si la pile est disponible
- [x] T023 Lancer `revue-spec`, `revue-securite` et `revue-a11y-rtl` sur le diff, corriger les points bloquants
