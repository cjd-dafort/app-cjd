# Tasks: Données réelles du club en recette

**Input**: `specs/038-donnees-reelles-recette/` (plan, spec, research, data-model, contracts, quickstart)

**Tests**: un test par scénario d'acceptation (constitution IX), écrit avant le code. Classeurs fictifs uniquement.

## Phase 1: Setup

- [X] T001 Ajouter `fastexcel-reader` (version de `fastexcel`) dans `api/pom.xml`
- [X] T002 [P] Ajouter les termes reprise, adhésion, date à confirmer, versement dans `docs/glossary.md`
- [X] T003 [P] Créer le générateur de classeurs fictifs, avec une variante par anomalie du contrat, dans `api/src/test/java/mr/cjd/site/clubimport/SampleWorkbooks.java`

## Phase 2: Foundational

- [X] T004 Écrire `api/src/main/resources/db/migration/V040__club_data_import.sql` selon `data-model.md` : colonnes, contraintes, garde d'immuabilité étendue (reprendre la version de V035_1), catégorie « Adhésion », table `club_data_import`
- [X] T005 Tester V040 (données existantes intactes, seule transition admise, insertion par l'API N-1) dans `api/src/test/java/mr/cjd/site/migration/MigrationV040Tests.java`
- [X] T006 [P] Ajouter `imported`, `datePending` et `dateGroupId` à `api/src/main/java/mr/cjd/site/cashbook/domain/CashTransaction.java` et `phonePending` à `api/src/main/java/mr/cjd/site/members/domain/Member.java`
- [X] T007 Déplacer sans les modifier les lots vers `api/src/main/resources/db/demo/site/` et `db/demo/club/` (V013_1, V014_1, V015_1, V022_1) ; `images/` ne bouge pas
- [X] T008 Tester dans `api/src/test/java/mr/cjd/site/demo/DemoDataTests.java` : chargement par défaut inchangé, base déjà chargée encore valide, emplacement inconnu ignoré (retour à la version N-1), `db/demo/site` seul sans membre, compte ni opération

## Phase 3: User Story 3 - Contrôler les fichiers avant de charger (P1)

**Goal**: contrôle à blanc complet. **Independent Test**: chaque anomalie fictive est signalée, base inchangée. Placée avant l'US1, qui en dépend.

- [X] T009 [P] [US3] Tester la lecture et chaque code d'anomalie du contrat dans `api/src/test/java/mr/cjd/site/clubimport/WorkbookCheckTests.java` (US3-1, SC-005)
- [X] T010 [P] [US3] Tester la commande à blanc, les codes de retour et la base inchangée dans `api/src/test/java/mr/cjd/site/clubimport/ImportCommandTests.java` (US3-1, US3-2, US3-3)
- [X] T011 [US3] Créer le module et la lecture des classeurs dans `api/src/main/java/mr/cjd/site/clubimport/` (`package-info.java`, `WorkbookReader.java`)
- [X] T012 [US3] Lire `decisions.csv` (`CATEGORIE`, `MENSUALITE`, `GARDER`, `EXCLURE`) dans `api/src/main/java/mr/cjd/site/clubimport/Decisions.java`
- [X] T013 [US3] Implémenter les contrôles et la normalisation des téléphones dans `api/src/main/java/mr/cjd/site/clubimport/WorkbookCheck.java`
- [X] T014 [US3] Implémenter le rapport sans donnée personnelle dans `api/src/main/java/mr/cjd/site/clubimport/ImportReport.java`
- [X] T015 [US3] Ajouter `import-club-data` à `api/src/main/java/mr/cjd/site/CjdApplication.java` et créer `api/src/main/java/mr/cjd/site/clubimport/ImportCommand.java`

**Checkpoint**: les vrais classeurs peuvent être contrôlés en local.

## Phase 4: User Story 1 - Retrouver les vrais membres, cotisations et comptes (P1) 🎯 MVP

**Goal**: chargement complet ou sans effet. **Independent Test**: totaux égaux aux lignes « Total » fictives.

- [X] T016 [P] [US1] Tester membres, numéros repris, séquence suivante et téléphone absent dans `api/src/test/java/mr/cjd/site/clubimport/ImportMembersTests.java` (US1-1)
- [X] T017 [P] [US1] Tester les mois consécutifs depuis l'adhésion, le découpage par exercice, l'avance et l'égalité suivi / caisse dans `api/src/test/java/mr/cjd/site/clubimport/ImportDuesTests.java` (US1-2)
- [X] T018 [P] [US1] Tester adhésions, entrées, sorties, totaux, absence de démonstration et retour arrière sur échec dans `api/src/test/java/mr/cjd/site/clubimport/ImportCashTests.java` (US1-3, US1-4, US1-5) ; dons anonymes ou `[À CONFIRMER]`, bénéficiaire, compte Masrvi unique
- [X] T019 [US1] Créer `api/src/main/java/mr/cjd/site/cashbook/api/CashIntake.java` et son implémentation dans `cashbook/domain/`
- [X] T020 [US1] Créer `api/src/main/java/mr/cjd/site/members/api/MemberIntake.java` et son implémentation : membres, barèmes, paiements sans reçu, mois figés
- [X] T021 [US1] Écrire le chargement en une transaction, avec une ligne au journal d'activité, dans `api/src/main/java/mr/cjd/site/clubimport/ClubDataImport.java`
- [X] T022 [P] [US1] Afficher `[À CONFIRMER]` pour un téléphone absent, mobile et desktop, dans `web/projects/admin/src/app/pages/members/members-desktop.ts`, `members-list.ts` et `member-detail.html`, avec leurs tests

**Checkpoint**: données réelles visibles en local.

## Phase 5: User Story 2 - Protéger les données personnelles (P1)

**Goal**: rien n'est exposé. **Independent Test**: valeurs fictives introuvables dans les sorties, chargement refusé en production.

- [X] T023 [P] [US2] Tester le refus en production et hors des profils `staging` et `dev` dans `api/src/test/java/mr/cjd/site/clubimport/ImportGuardTests.java` (US2-1, FR-017)
- [X] T024 [P] [US2] Tester qu'aucun nom, téléphone ou montant ne sort, y compris sur une erreur de la base, dans `api/src/test/java/mr/cjd/site/clubimport/ImportOutputTests.java` (US2-3)
- [X] T025 [P] [US2] Tester que les API publiques n'exposent rien de la reprise dans `api/src/test/java/mr/cjd/site/clubimport/ConfirmDateTests.java` (US2-5)
- [X] T026 [US2] Implémenter les refus dans `api/src/main/java/mr/cjd/site/clubimport/ImportGuard.java`
- [X] T027 [P] [US2] Refuser tout classeur suivi par git : étendre `.claude/hooks/garde-fichiers.mjs` et ses tests, et ajouter le contrôle à la CI dans `.github/workflows/` (US2-2)
- [X] T028 [US2] Tester puis écrire `infra/import-staging.sh` (à blanc ou `--apply`, montage en lecture seule, suppression des classeurs après succès) avec `infra/tests/import-staging.bats` (US2-4)
- [X] T029 [P] [US2] Tester que le registre, les cotisations et la caisse reprises répondent 401 sans session et 403 pour un éditeur dans `api/src/test/java/mr/cjd/site/clubimport/ConfirmDateTests.java` (FR-016)

## Phase 6: User Story 4 - Recharger (P2)

**Goal**: recharge sûre. **Independent Test**: charger, remettre à zéro, recharger : mêmes totaux.

- [X] T030 [P] [US4] Tester second chargement refusé, chargement refusé si des membres ou opérations de démonstration sont présents, recharge identique et redémarrage sans ajout dans `api/src/test/java/mr/cjd/site/clubimport/ImportReloadTests.java` (US4-1, US4-2, US4-3)
- [X] T031 [US4] Passer `STAGING_DEMO_LOCATIONS` à l'API dans `infra/compose.staging.yml` (`.env.staging.example` protégé par le hook `secrets` : ligne documentée dans le runbook, à ajouter par l'utilisateur), et adapter le contrôle « démonstration seulement » de `infra/tests/staging-isolation.sh`
- [X] T032 [US4] Ajouter `import-staging.sh` à la liste blanche de `infra/staging-entry.sh` et à `infra/tests/staging-entry.bats`, et l'envoyer depuis `.github/workflows/staging.yml`

## Phase 7: User Story 5 - Compléter les opérations reprises (P2)

**Goal**: saisir la date d'un versement et joindre les justificatifs. **Independent Test**: mention disparue, montant et mois inchangés.

- [X] T033 [P] [US5] Tester la confirmation de date : parts liées, reçus numérotés, date future, mois clôturé, seconde tentative, opération ordinaire, journal, 401 et 403 dans `api/src/test/java/mr/cjd/site/clubimport/ConfirmDateTests.java` (US5-2, US5-4, US5-5, US5-6)
- [X] T034 [P] [US5] Tester l'ajout d'un justificatif à un versement, une adhésion, une entrée et une sortie, puis les refus (opération ordinaire, annulée ou déjà pourvue, retrait, 401, 403) dans `api/src/test/java/mr/cjd/site/clubimport/ImportedReceiptTests.java` (US5-3, US5-6)
- [X] T035 [P] [US5] Tester le filtre et le refus de clôture dans `api/src/test/java/mr/cjd/site/clubimport/ConfirmDateTests.java` (US5-1, US5-7)
- [X] T036 [US5] Implémenter `api/src/main/java/mr/cjd/site/cashbook/domain/ImportedOperations.java` et les deux routes de `contracts/imported-operations.yaml` dans `cashbook/web/TransactionController.java`
- [X] T037 [US5] Mettre à jour `paid_on` et numéroter les reçus à la confirmation, par un événement écouté dans la même transaction par `api/src/main/java/mr/cjd/site/members/domain/`
- [X] T038 [US5] Ajouter le filtre `datePending` et le refus `DATES_PENDING` dans `cashbook/infra/TransactionQueries.java` et `cashbook/domain/MonthClosingService.java`
- [X] T039 [US5] Afficher la mention et le filtre, mobile et desktop, dans `web/projects/admin/src/app/pages/cash/cash-journal-mobile.*` et `cash-journal-desktop.*`, et la mention dans l'historique de `pages/members/member-detail.*`
- [X] T040 [US5] Ajouter les deux saisies, séparées, dans `web/projects/admin/src/app/pages/cash/transaction-detail.*`, et le refus dans `closing-page.*`
- [X] T041 [US5] Indiquer le nombre et le montant à confirmer (FR-022) dans `api/src/main/java/mr/cjd/site/reports/` et `web/projects/admin/src/app/pages/reports/reports-page.*`, avec tests
- [ ] T042 [US5] Écrire le parcours mobile et desktop `web/e2e/import-dates.spec.ts`

## Phase 8: Polish et chargement

- [X] T043 [P] Mettre à jour `specs/024-deploiement-recette/spec.md` (US2-4, FR-010, SC-003), `docs/runbooks/recette.md` (données réelles en HTTP, relances WhatsApp vers de vrais membres), `.claude/rules/infra-securite.md`, `docs/adr/0007-modele-de-caisse.md` et le skill `demo-local` (FR-021)
- [ ] T044 `./mvnw verify`, `npm run build && npm test`, E2E affectés, bats et shellcheck verts
- [ ] T045 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl`, puis `verification-maquette` soumise à l'utilisateur ; ouvrir la PR et suivre la CI jusqu'à `ci-ok`
- [X] T046 Avec l'utilisateur : contrôler les vrais classeurs en local et remplir `data/decisions.csv`
- [ ] T047 Après confirmation de l'utilisateur : remise à zéro puis chargement de la recette selon `quickstart.md`, en mesurant la durée (SC-006)
- [ ] T048 Le trésorier compare le solde Masrvi réel au solde affiché (SC-007)

## Dependencies

- Phase 2 bloque tout. US3 → US1 → US4 et US5. US2 : T023, T024, T026 et T027 dès la fin de l'US3 ; T025, T028 et T029 après l'US1.
- T047 attend la fusion, le déploiement en recette et la confirmation de l'utilisateur.

## Parallel Example

Après la phase 2 : T009 et T010. Après l'US3 : T016, T017, T018, T023 et T024.

## Implementation Strategy

MVP : phases 1 à 4, utilisable en local avec les vrais classeurs. Ensuite US2, sans laquelle rien ne part sur le serveur,
puis US4 et US5.
