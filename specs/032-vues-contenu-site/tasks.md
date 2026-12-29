# Tasks: Vues PC — contenu du site

## Phase 1 — Serveur P1
- [x] T001 Tests 401/403/200 éditeur sur accroche et constat ; ouvrir les droits (contrôleurs, règles d'URL)
- [x] T002 Constat : 4 résultats maximum et publication bloquée si « à confirmer » (tests puis code)
- [x] T003 Accroche : publication refusée si mot en or absent ou > 220 caractères en FR ou AR (tests puis code)
- [x] T004 Routes et menu du backoffice : accroche et constat pour l'éditeur

## Phase 2 — US1 « Page d'accueil » (004.2)
- [x] T005 Aperçu en direct avec le composant du site public
- [x] T006 En-tête, langues, complétude, raisons de blocage, messages selon BO-PC-Page
- [x] T007 Tests Vitest et E2E mobile + desktop

## Phase 3 — US2 « Constat » (005.1)
- [x] T008 Écran PC selon BO-PC-Constat (poignée, pastille, aperçu, 4 maximum)
- [x] T009 Tests Vitest et E2E

## Phase 4 — US3 « Actions » (006.1)
- [x] T010 API liste : année, lieu, date, version arabe, modifications non publiées, auteur
- [x] T011 Tableau avec onglets, filtres, recherche, poignée, sélection « Repasser en brouillon »
- [x] T012 Fiche selon BO-PC-Actions (mise en avant, position, historique, suppression, annulation)
- [x] T013 Tests Vitest et E2E

## Phase 5 — US4 Historique (006.2) et US5 Actualités (010.3)
- [x] T014 Historique en deux colonnes avec confirmation et annulation
- [x] T015 Liste des actualités en tableau avec fiche, partage, sélection
- [x] T016 Tests Vitest et E2E

## Phase 6 — US6/US7 Recadrages (004.3, 006.4)
- [ ] T017 Ratios 27:20 et 12:7, reprise des médias existants (tests)
- [ ] T018 Recadrage en page générique avec aperçus du site
- [ ] T019 Tests Vitest et E2E

## Phase 7 — Finition
- [ ] T020 `verify`, `build`, `test`, E2E affectés ; revues ; PR ; CI
