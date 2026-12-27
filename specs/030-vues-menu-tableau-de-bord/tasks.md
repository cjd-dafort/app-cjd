# Tâches : SPEC 030 — Vues PC : menu, tableau de bord et journal

Chemins : `API` = `api/src/main/java/mr/cjd/site`, `ADM` = `web/projects/admin/src/app`.

## Phase 1 : US1 — Menu (P1)

Test indépendant : réduire le menu, changer de page, recharger.

- [x] T001 [US1] Tests Vitest (ordre de « Finances », « Mon compte », repli d'office à 1300 px sans écraser le choix, pastilles « {n} à traiter ») dans `ADM/layout/bo-sidebar.spec.ts` et `sidebar-state.spec.ts`
- [x] T002 [US1] Ordre du seul menu latéral et entrée « Mon compte » dans `ADM/layout/navigation.ts` et `navigation.service.ts` (barre d'onglets et « Plus » inchangés), texte des pastilles dans `bo-sidebar.ts`
- [x] T003 [US1] Repli d'office à 1300 px ou moins dans `ADM/layout/sidebar-state.ts`
- [x] T004 [US1] Pastilles rafraîchies après chaque action (messages, dépenses) sans navigation, dans `ADM/pages/messages/messages-counter.ts` et ses appelants
- [ ] T005 [US1] E2E `web/e2e/sidebar.spec.ts` (bureau) et non-régression `navigation.spec.ts` (mobile)

## Phase 2 : US2 — Tableau de bord (P1)

Test indépendant : valider les dépenses en attente, la tâche disparaît.

- [x] T006 [US2] Tests JUnit (repères, comptes, nouvelles tâches, portée par rôle, 401) dans `api/src/test/java/mr/cjd/site/dashboard/`
- [x] T007 [P] [US2] Soldes, totaux du mois et mois à clôturer dans `API/cashbook/api/CashTodoApi.java` et `cashbook/domain/CashTodoService.java`
- [x] T008 [P] [US2] Encaissé, attendu, effectifs et relances dans `API/members/api/`
- [x] T009 [P] [US2] Cartes à générer : `API/cards/api/CardTodoApi.java` et son service
- [x] T010 [US2] `tiles`, `accounts`, `MONTH_TO_CLOSE`, `CARDS_TO_GENERATE`, `DONATION_NUMBERS` dans `API/dashboard/domain/` ; retrait de `actions`, `recentMessages`, `schoolYear`
- [x] T011 [US2] Tests JUnit de la recherche (accents, six résultats et total, rôles, 400, 401) dans `api/src/test/java/mr/cjd/site/dashboard/SearchTests.java`
- [x] T012 [US2] `GET /api/admin/search` : `API/dashboard/web/SearchController.java`, `domain/SearchService.java`, lectures dans `content/api` et `members/api`
- [ ] T013 [US2] Tests Vitest (ordre FR-008, téléphone inchangé, rôles, « Tout est à jour », recherche et « Échap ») dans `ADM/pages/dashboard/`
- [ ] T014 [US2] Disposition PC d'après `BO-PC-Accueil` dans `ADM/pages/dashboard/dashboard.{ts,html}`, `dashboard.models.ts`, `todo-links.ts`
- [ ] T015 [US2] Recherche globale dans `ADM/pages/dashboard/dashboard-search.ts`
- [ ] T016 [US2] E2E `web/e2e/dashboard.spec.ts` (bureau et mobile)

## Phase 3 : US3 — Journal (P2)

Test indépendant : changer un rôle, ouvrir la ligne, lire « Avant » et « Après ».

- [ ] T017 [US3] Tests JUnit (onglets, tri, ids, export Excel et PDF de la sélection inscrit au journal, 401, 403, CSRF) dans `api/src/test/java/mr/cjd/site/dashboard/`
- [ ] T018 [US3] `tab`, `sort`, `direction`, `tabs`, `/ids` dans `API/dashboard/` (contrat `contracts/api.md`)
- [ ] T019 [US3] `POST export.xlsx` et `export.pdf` avec `API/common/listing/`
- [ ] T020 [US3] Tests Vitest de la liste, de la fiche et de « Voir dans {vue} » (absent pour une connexion) dans `ADM/pages/activity/`
- [ ] T021 [US3] Liste et fiche sur PC avec `ui-data-list` dans `ADM/pages/activity/` ; liste par jour et export CSV conservés au téléphone
- [ ] T022 [US3] E2E `web/e2e/activity.spec.ts` (bureau et mobile)

## Phase 4 : finition

- [ ] T023 Glossaire `docs/glossary.md` (avant de nommer les nouveaux termes)
- [ ] T024 `./mvnw verify`, `npm run build && npm test`, E2E affectés
- [ ] T025 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl`, `verification-maquette`, puis PR

## Dépendances et parallélisme

US1, US2 et US3 sont indépendantes. T007 à T009 peuvent se faire en parallèle. MVP : US1 puis US2.
