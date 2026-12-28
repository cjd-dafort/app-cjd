# Tasks: Vues PC — bureau et partenaires

## Phase 1 — API (bloquante)

- [x] T001 Tests d'intégration (rouges) : années, fonction facultative, passage groupé, ordre des publics, exports, 401/403, dans `api/src/test/java/mr/cjd/site/team/`
- [x] T002 Migration `V033__board_term_years.sql`, `BoardMember`, validation, DTO, `TeamService`
- [x] T003 `PUT board-members/status` et `PUT audiences/order` (journal, cache public)
- [x] T004 `TeamExportService` et routes d'export
- [x] T005 Glossaire : « Années au bureau » → `termYears` dans `docs/glossary.md`

## Phase 2 — Composants partagés

- [x] T006 [US1] `ui-data-list` : poignée, flèches, annonce, avec tests dans `web/projects/ui/src/lib/data-list/`
- [x] T007 [US5] `ui-media-crop-page` : cadre rond, aide, aperçu projeté, avec tests

## Phase 3 — Écrans sur ordinateur

- [x] T008 [US1] `bo-board-desktop` : en-tête, rubriques, liste du bureau, onglets, recherche, ordre, sélection, export
- [x] T009 [US2] Fiche membre (ajout, modification, suppression, fiche liée, années, saisie protégée, annulation)
- [x] T010 [US4] Onglet « Anciens » et années au téléphone (`former-page`)
- [x] T011 [US3] Liste et fiche des partenaires
- [x] T012 [US6] Liste et fiche des textes
- [x] T013 [US5] Recadrage du portrait, envoyé à l'enregistrement
- [x] T014 Adresses existantes renvoyées vers `/board` sur ordinateur

## Phase 4 — Vérification

- [x] T015 E2E `board`, `board-member`, `partner` (ordinateur et téléphone)
- [x] T016 `./mvnw verify`, `npm run build && npm test`, revues (spec, sécurité, a11y/RTL, maquette), PR

## Phase 5 — Écarts de maquette

- [x] T017 Recadrage en page, fiches resserrées, sous-titres de position, numérotation des anciens, menu (planches `BO-PC-*`)
