# Tasks: Vue « Rapports : catégories, subventions, soldes » (SPEC 015.3)

Préalable : SPEC 015, 015.4 (lot 037) et 011.2 livrées. Aucune mise en place ni migration.

## Phase 1 — US1 : lire les trois listes (P1)

**Test indépendant** : la somme des dépenses par catégorie est égale au total de l'en-tête.

- [ ] T001 [US1] Tests Vitest des lignes, onglets, tri, « Soldée », clôturées masquées (FR-001, SC-001) dans `web/projects/admin/src/app/pages/reports/report-lists.spec.ts`
- [ ] T002 [US1] Lignes et listes (`ListState` + `localListSource`) dans `web/projects/admin/src/app/pages/reports/report-lists.ts`
- [ ] T003 [US1] Trois listes et leurs fiches (scénarios 1 à 5) dans `web/projects/admin/src/app/pages/reports/report-lists-desktop.ts`
- [ ] T004 [US1] Branchement, `?view=` (scénario 6), hauteur sans défilement dans `reports-page.ts` et `reports-page.html` ; tests dans `reports-page.spec.ts`

## Phase 2 — US2 : exporter (P2)

- [ ] T005 [US2] Tests `ReportListExportTests` (contenu et ordre, journal, 400, 401, 403, 404) dans `api/src/test/java/mr/cjd/site/reports/ReportListExportTests.java`
- [ ] T006 [US2] `ReportListExportService` et `ReportListExportController` dans `api/src/main/java/mr/cjd/site/reports/`
- [ ] T007 [US2] Menu « Exporter » et « Exporter la sélection » dans `reports.service.ts` et `report-lists-desktop.ts` ; test Vitest

## Phase 3 — US3 : téléphone (P2)

- [ ] T008 [US3] Vérifier par test les trois sections à 390 px dans `reports-page.spec.ts`

## Phase 4 — Finitions

- [ ] T009 Parcours `web/e2e/reports-lists.spec.ts` ; mise à jour de `web/e2e/reports.spec.ts`
- [ ] T010 `./mvnw spotless:apply verify`, `npm ci && npm run build && npm test`, `prettier`

## Dépendances

T001 → T002 → T003 → T004 ; T005 → T006 → T007 ; T008 et T009 après T004 ; T010 à la fin.
US1 et la partie API d'US2 sont parallélisables.
