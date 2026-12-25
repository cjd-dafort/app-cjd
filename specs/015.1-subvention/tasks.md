# Tasks: Créer et suivre une subvention

Conception : [plan.md](plan.md), [data-model.md](data-model.md), [contracts/grants-api.md](contracts/grants-api.md),
[research.md](research.md). « USn-m » désigne le scénario m de la User Story n.

Chemins abrégés : `api:` = `api/src/main/java/mr/cjd/site/`, `test:` = `api/src/test/java/mr/cjd/site/`,
`bo:` = `web/projects/admin/src/app/pages/reports/`.

## Phase 1: Foundational

- [x] T001 [P] Termes dans `docs/glossary.md` : statut « Accordée » (`GRANTED`), dépassement du reçu (`receivedOverrun`), numéro de justificatif (`receiptNumber`), hors période (`outsidePeriod`)
- [x] T002 Migration `api/src/main/resources/db/migration/V022_5__grant_arabic_title_and_start.sql` : `title_ar text NULL` (« non vide, 140 caractères au plus »), `awaiting_start boolean NOT NULL DEFAULT false` ; test `test:reports/MigrationV022GrantTests.java` (lignes existantes inchangées, insertion N-1 sans les colonnes)
- [x] T003 `Grant` et `GrantStatus` à trois statuts (R-01) dans `api:reports/domain/` ; filtre par défaut = Accordée + En cours dans `GrantRepository.java` ; usages de `isOngoing()` adaptés
- [x] T004 [P] Modèles et appels du contrat dans `bo:reports.models.ts`, `bo:reports.service.ts`, `bo:reports.testing.ts`

## Phase 2: User Story 1 - Enregistrer une subvention (P1)

**Test indépendant** : créer une subvention liée à un partenaire, puis une avec un bailleur libre ; chaque fiche s'ouvre avec les valeurs saisies.

- [x] T005 [US1] Tests API dans `test:reports/GrantTests.java` et `ReportsAuthorizationTests.java` : US1-1 à US1-4, trois statuts et toutes leurs transitions, statut absent (création `GRANTED`, modification inchangée), partenaire visible, masqué et supprimé, journal avec objet AR et statut, conflit de version, 401 et 403
- [x] T006 [US1] `titleAr`, `status`, `partnerName` et nom imposé par le partenaire (R-02) dans `api:reports/domain/GrantService.java`, `api:reports/web/GrantController.java`, `api:reports/web/dto/` ; routes `close` et `reopen` retirées
- [x] T007 [US1] Formulaire refait d'après les planches (`bo-form-page`, bailleur, objet AR en `lang="ar" dir="rtl"`, statut, convention, champs conservés, suppression) dans `bo:grant-form.{ts,html,spec.ts}` : US1-1 à US1-4, ouverture de la fiche, échec de convention sans doublon, convention non PDF ou de plus de 15 Mo, « Rechargez », axe
- [x] T008 [US1] Trois statuts dans la liste `bo:reports-page.html` et `bo:reports-page.spec.ts`

## Phase 3: User Story 2 - Suivre la subvention sur sa fiche (P1)

**Test indépendant** : reçu 250 000 et dépensé 80 000 sur 500 000 accordés : reste 170 000, « 32 % du reçu dépensé ».

- [x] T009 [US2] Tests API dans `test:reports/GrantReportTests.java` : US2-1 à US2-3, numéros J-01 (date, puis enregistrement ; sans justificatif : aucun numéro), rien reçu, reste négatif, opérations à valider et annulées exclues des totaux
- [x] T010 [US2] `receivedOverrun` dans `api:reports/domain/GrantFigures.java` ; `receiptId`, `receiptNumber`, `receiptContentType` dans `GrantReport.java`, `GrantReportService.java`, `api:cashbook/api/CashFigures.java` et `api:cashbook/infra/CashFiguresQueries.java`
- [x] T011 [US2] Fiche `bo:grant-page.{ts,html,spec.ts}` d'après les planches, en remplacement de `bo:grant-report.*` ; route dans `web/projects/admin/src/app/app.routes.ts` ; US2-1 à US2-3, barre bornée à 100 %, justificatif ouvert dans `bo-receipt-viewer`, objet AR absent = `[À CONFIRMER]`, listes vides, axe

## Phase 4: User Story 3 - Rattacher des opérations depuis la fiche (P1)

**Test indépendant** : rattacher une recette et deux dépenses en une fois ; chiffres, listes et historiques à jour.

- [x] T012 [US3] Tests API dans `test:reports/GrantAllocationTests.java` et `ReportsAuthorizationTests.java` : US3-1 à US3-4, filtres, période, plafond de 100, exclusions (transfert, contre-passation, rejetée, annulée, déjà rattachée), tout ou rien, action liée conservée, opération inchangée, clôture simultanée, 401 et 403
- [x] T013 [US3] `CashFigures.allocatable(...)` dans `api:cashbook/` ; `api:reports/domain/GrantAllocationService.java` ; routes `allocatable` et `allocations` dans `GrantController.java`
- [x] T014 [US3] Boîte `bo:grant-allocate-dialog.{ts,html,spec.ts}` ouverte par « Rattacher » : US3-1 à US3-4, recherche, type, toutes les dates, « Hors période », plafond de 100, erreur nommant l'opération, focus rendu, axe

## Phase 5: User Story 4 - Remettre le rapport au bailleur (P1)

**Test indépendant** : exporter la subvention de la US2 ; montants, opérations et numéros identiques à la fiche.

- [x] T015 [US4] Tests API dans `test:reports/GrantExportTests.java`, `ReportsAuthorizationTests.java`, `test:team/PartnerTests.java`, `test:media/MediaApiTests.java` : US4-1 à US4-3, mêmes chiffres et numéros que la fiche (SC-003), types de cellules, texte `=…` jamais en formule, ni bénéficiaire ni auteur, logo absent ou SVG, arabe, 200 opérations en moins de 5 s (SC-004), en-têtes, journal, 401 et 403
- [x] T016 [US4] `MediaApi.printImage` dans `api:media/`, `TeamApi.partnerLogo` dans `api:team/`, dépendance `settings :: api` dans `api:reports/package-info.java`
- [x] T017 [US4] `api:reports/infra/GrantReportPdf.java`, `api:reports/infra/GrantReportWorkbook.java`, routes `report.pdf` et `report.xlsx` avec trace dans la même transaction ; export CSV de la subvention retiré
- [x] T018 [US4] Boutons « Rapport PDF » et « Excel », attente, erreur (US4-3) et rappel de relire les libellés dans `bo:grant-page.*` ; `bo:print/grant-print.*` et sa route retirés

## Phase 6: Polish

- [x] T019 E2E mobile et ordinateur des quatre récits dans `web/e2e/grants.spec.ts` ; `reports.spec.ts`, `captures-015.spec.ts` et `widths.spec.ts` (360 à 1920 px) adaptés
- [ ] T020 `./mvnw spotless:apply verify`, `npm run build`, `npm test`, hooks, E2E
- [x] T021 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` ; `verification-maquette` soumise à l'utilisateur — aucun point bloquant ; écarts de maquette corrigés

## Dependencies

- API : T002 → T003 → T006 → T010 → T013 → T017 ; T016 → T017. Chaque tâche de tests précède le code de son récit.
- Backoffice : T004 → T007, T008 → T011 → T014, T018.
- Les deux chaînes avancent en parallèle, le contrat étant figé. T019 demande les deux ; puis T020 → T021. — aucun point bloquant ; écarts de maquette corrigés
- Première livraison utile : US1 et US2 ; US3 et US4 complètent la PR, toutes étant P1.
