# Tasks: Modèle commun des listes sur ordinateur

**Input**: `specs/011.2-modele-listes-pc/` (plan, spec, research, data-model, contracts, quickstart)

**Tests**: un test par scénario d'acceptation (constitution IX), écrit avant le code de sa phase.

Format : `[ID] [P?] [Story] Description`. **[P]** : fichiers différents, sans dépendance sur une tâche ouverte.
Chemins abrégés : `API` = `api/src/main/java/mr/cjd/site`, `APITEST` = `api/src/test/java/mr/cjd/site`,
`UI` = `web/projects/ui/src/lib/data-list`, `LIST` = `web/projects/admin/src/app/shared/list`,
`CASH` = `web/projects/admin/src/app/pages/cash`.

## Phase 1: Préparation

- [X] T001 Relire dans l'artifact distant les planches `BO-PC-Caisse`, `BO-PC-Validation`, `BO-PC-Journal`, `BO-PC-Registre` et `BO-PC-Caisse-Reduit` ; signaler tout écart avec `docs/design/sources/` et corriger `specs/011.2-modele-listes-pc/contracts/data-list-ui.md` si un texte a changé
- [X] T002 [P] Ajouter les termes de la spec (liste, onglet, sélection, fiche, validation groupée) à `docs/glossary.md`

## Phase 2: Fondations

**Bloque toutes les user stories.**

- [X] T003 Déplacer `SearchFold` de `API/dashboard/domain/` vers `API/common/SearchFold.java`, adapter ses imports, le commentaire Java et `APITEST/dashboard/AuditLogFoldTests.java` ; ne pas toucher `V011_1__audit_log_details.sql`
- [X] T004 Créer `api/src/main/resources/db/migration/V022_8__cash_transaction_search.sql` : `search_text text GENERATED ALWAYS AS (audit_fold(label || ' ' || coalesce(payee, ''))) STORED`, ajout seul, sans index
- [X] T005 [P] Créer les types `ListColumn`, `ListTab`, `ListFilter`, `ListAction`, `PageSize` (`'auto'`, 10, 25, 50) dans `UI/data-list.models.ts` et les exporter dans `web/projects/ui/src/public-api.ts`
- [X] T006 [P] Ajouter à `docs/design/jetons.md` et `web/projects/ui/src/styles/tokens.css` les couleurs des planches encore sans jeton

## Phase 3: User Story 1 - Trouver une ligne sans faire défiler la page (P1) 🎯 MVP

**Goal**: la Caisse sur ordinateur, avec onglets, recherche, filtres, tri et pagination, sans défilement de page.

**Independent Test**: 1366 × 768, 52 opérations : la page ne défile pas, la pagination mène à toutes les lignes.

### Tests

- [X] T007 [P] [US1] Tests d'API dans `APITEST/cashbook/TransactionListTests.java` : recherche sans accents ni majuscules (libellé, tiers, catégorie, compte), `%`, `_` et apostrophe cherchés tels quels, tri par chaque colonne dans les deux sens, aucune ligne répétée ni omise à valeurs égales, nombres des onglets, page trop grande, 400 (colonne inconnue, `q` de plus de 100 caractères), réponse sans nouveaux paramètres inchangée (FR-003, FR-004)
- [X] T008 [P] [US1] Test SC-002 dans `APITEST/cashbook/TransactionListPerformanceTests.java` : 5 000 opérations, recherche et tri, réponse < 500 ms (médiane de plusieurs appels)
- [X] T009 [P] [US1] Compléter `APITEST/cashbook/CashBookAuthorizationTests.java` : 401 et 403 (éditeur) sur `GET /` avec les nouveaux paramètres (FR-009)
- [X] T010 [P] [US1] Tests Vitest + axe dans `UI/data-list.spec.ts`, `UI/data-list-pager.spec.ts` et `UI/fit-rows.spec.ts` : scénarios 1 à 8, `aria-sort`, flèches des onglets (LTR et RTL), minimum de 3 lignes, liste vide distincte de « Aucun résultat pour ces filtres », erreur avec « Réessayer » (FR-006, FR-010)
- [X] T011 [P] [US1] Tests de `LIST/list-state.spec.ts` : effets de `data-model.md` (onglet, filtre, recherche, tri, page, « Auto »), recherche différée de 250 ms, réponse périmée ignorée, filtres gardés après un échec (FR-003, FR-006)

### Implémentation

- [X] T012 [US1] Étendre `API/cashbook/infra/TransactionQueries.java` : filtre `q` et `tab`, énumérations `TransactionTab` et `TransactionSort`, tri départagé par `t.id`, `count(*) FILTER` pour les onglets, page ramenée à la dernière (dépend de T003, T004) (FR-003, FR-004)
- [X] T013 [US1] Étendre `API/cashbook/domain/TransactionService.java`, `API/cashbook/web/TransactionController.java` et `API/cashbook/web/dto/TransactionPage.java` selon `contracts/cashbook-list-api.md`
- [X] T014 [P] [US1] Créer `UI/fit-rows.ts` : `ResizeObserver`, max(3, ⌊place ÷ 44⌋), sans mesure côté serveur ni en test (FR-002, FR-006)
- [X] T015 [P] [US1] Créer `UI/data-list-pager.ts` : « 1 à 10 sur 52 », « 0 résultat », « Lignes », numéros avec « … » au-delà de 7 pages, boutons désactivés
- [X] T016 [US1] Créer `UI/data-list.ts` : onglets, recherche, filtres, « Effacer », tableau (`uiCell`, `aria-sort`, colonnes `secondary` et `optional` en container queries), états chargement, vide, sans résultat et erreur, annonce `role="status"`, carte ajustée au contenu ; exporter dans `web/projects/ui/src/public-api.ts` (dépend de T005, T014, T015) (FR-001, FR-010)
- [X] T017 [US1] Créer `LIST/list-state.ts` (requête, page, tri, chargement) (dépend de T005)
- [X] T018 [US1] Étendre `CASH/cash.models.ts`, `CASH/cash.service.ts` et `CASH/cash.testing.ts` : `tabs`, `q`, `tab`, `sort`
- [X] T019 [US1] Extraire le journal du téléphone, sans changement visible, dans `CASH/cash-journal-mobile.{ts,html}` avec ses tests déplacés dans `CASH/cash-journal-mobile.spec.ts` (FR-013)
- [X] T020 [US1] Créer `CASH/cash-journal-desktop.{ts,html,spec.ts}` : colonnes, onglets et filtres de la planche, plus « Rejetée » et « Annulée » ; plus récente en premier ; aucune période par défaut (dépend de T016 à T018) (FR-001)
- [X] T021 [US1] Refaire la mise en page ordinateur de `CASH/cash-page.{ts,html}` : hauteur `100dvh`, bandeau d'une ligne (disponible, solde de la période, comptes, « Gérer », « Contrôle et clôture », « Catégories »), retrait du panneau « À valider », `?status=PENDING` ouvre l'onglet ; adapter `CASH/cash-page.spec.ts` (FR-002, FR-012)
- [X] T022 [US1] Créer `web/e2e/list-contract.ts` (tri, filtre, pagination, clavier, absence de défilement) et `web/projects/admin/src/app/testing/list-contract.ts` ; les appeler depuis `web/e2e/cash.spec.ts` et `CASH/cash-journal-desktop.spec.ts` (SC-001)
- [X] T023 [US1] Adapter `web/e2e/cash.spec.ts` au nouvel écran et contrôler dans `web/e2e/widths.spec.ts` l'absence de défilement de page à 1180 × 760, 1366 × 768, 1440 × 900 et 1920 × 1080, menu réduit et déplié (FR-002, SC-003)

**Checkpoint**: la Caisse est utilisable avec la nouvelle liste ; un clic sur une ligne ouvre encore la page entière.

## Phase 4: User Story 2 - Consulter et agir dans la fiche (P1)

**Goal**: la fiche à droite, avec les mêmes décisions que la page entière.

**Independent Test**: ouvrir une opération, passer à la suivante jusqu'à changer de page, fermer ; le focus est sur la bonne ligne.

### Tests

- [X] T024 [P] [US2] Compléter `UI/data-list.spec.ts` : ouverture par clic et au clavier, ligne repérée, Échap, retour du focus, bornes désactivées, axe fiche ouverte (FR-010)
- [X] T025 [P] [US2] Compléter `LIST/list-state.spec.ts` : voisine d'une autre page, fiche fermée quand la ligne quitte le résultat
- [X] T026 [P] [US2] Compléter `CASH/transaction-detail.spec.ts` : en mode fiche, mêmes informations et décisions selon le rôle (FR-011), lien vers la page entière

### Implémentation

- [X] T027 [US2] Ajouter la fiche à `UI/data-list.ts` : `<aside>`, « Ligne précédente », « Ligne suivante », « Fermer le détail », focus, 348 px (328 px sous 1390 px), au-dessus du tableau sous 1000 px
- [X] T028 [US2] Ajouter à `LIST/list-state.ts` l'ouverture, les voisines et le changement de page
- [X] T029 [US2] Ajouter l'entrée `panel` à `CASH/transaction-detail.{ts,html}` : disposition étroite, sans en-tête de page ni déplacement du focus vers `#detail-title` de la page entière (FR-011)
- [X] T030 [US2] Brancher la fiche dans `CASH/cash-journal-desktop.{ts,html}` et rendre ordinaire le bouton « Dépense » de `CASH/cash-page.html` quand elle est ouverte (FR-005)
- [X] T031 [US2] Adapter `web/e2e/operation-detail.spec.ts` et `web/e2e/cash.spec.ts` : valider et refuser depuis la fiche, page entière par son adresse, téléphone inchangé ; ajouter la fiche ouverte aux contrôles de `web/e2e/widths.spec.ts` (FR-002, FR-013)

**Checkpoint**: consulter, valider et refuser sans quitter la liste.

## Phase 5: User Story 3 - Agir sur plusieurs lignes (P2)

**Goal**: sélection et validation groupée.

**Independent Test**: trois opérations cochées, dont deux dépenses à valider d'une autre personne : seules ces deux-là changent.

### Tests

- [X] T032 [P] [US3] Créer `APITEST/cashbook/BulkValidationTests.java` : éligibles et écartées par raison, ses propres dépenses, solde diminué au fur et à mesure, version changée, 1 à 500 lignes (422 au-delà), une ligne de journal par dépense, aperçu sans écriture, 409 sans validation partielle (FR-007)
- [X] T033 [P] [US3] Compléter `APITEST/cashbook/CashBookAuthorizationTests.java` : 401 et 403 sur `/ids`, `/bulk-validation/preview` et `/bulk-validation` (trésorier refusé sur les deux dernières) (FR-009)
- [X] T034 [P] [US3] Compléter `UI/data-list.spec.ts` et `LIST/list-state.spec.ts` : barre de sélection, « 1 ligne sélectionnée », « Sélectionner les {n} », sélection gardée (page, tri), vidée (onglet, filtre), réduite au résultat (recherche)

### Implémentation

- [X] T035 [US3] Ajouter `ids` au filtre et la lecture des identifiants (10 000 au plus, 422 au-delà) dans `API/cashbook/infra/TransactionQueries.java`, puis `GET /ids` dans `API/cashbook/web/TransactionController.java`
- [X] T036 [US3] Créer `API/cashbook/domain/BulkValidation.java` et ses DTO dans `API/cashbook/web/dto/`, puis les deux routes dans `API/cashbook/web/TransactionController.java`, réservées à ADMIN (FR-007)
- [X] T037 [US3] Ajouter cases, barre de sélection et actions à `UI/data-list.ts`, et la sélection à `LIST/list-state.ts`
- [X] T038 [US3] Brancher « Valider » dans `CASH/cash-journal-desktop.{ts,html}` avec `bo-confirm-dialog` (nombre et total) et les messages « {n} dépenses validées », dépenses écartées et « Aucune dépense à valider dans la sélection » ; action absente pour le trésorier
- [X] T039 [US3] Ajouter la validation groupée à `web/e2e/cash.spec.ts` et la sélection à `web/e2e/list-contract.ts`

## Phase 6: User Story 4 - Exporter la liste (P2)

**Goal**: Excel et PDF de la sélection ou du résultat filtré, inscrits au journal.

**Independent Test**: filtrer les dépenses, exporter dans les deux formats : mêmes lignes, deux inscriptions au journal.

### Tests

- [X] T040 [P] [US4] Créer `APITEST/common/ListExportTests.java` : classeur (types, texte « =1+1 » non interprété), PDF (en-tête répété, pagination, cellule arabe, caractère sans glyphe), 10 000 lignes sans dépassement de mémoire (SC-005)
- [X] T041 [P] [US4] Créer `APITEST/cashbook/TransactionExportTests.java` : lignes, ordre et sélection exacts, 422 (aucune ligne, plus de 10 000), journal sans recherche ni donnée exportée, `no-store`, 401 et 403 (éditeur), CSV inchangé (FR-008, FR-009, SC-005)
- [X] T042 [P] [US4] Créer `UI/data-list-export.spec.ts` : textes du menu avec et sans sélection, Échap, focus, axe, menu absent sans le droit d'exporter (FR-009, FR-010)

### Implémentation

- [X] T043 [P] [US4] Créer `API/common/listing/ListExport.java`, `ListWorkbook.java` et `ListPdf.java` (Readex Pro ; contours Java2D pour l'arabe) selon R-08 ; exposer le paquet aux autres modules
- [X] T044 [US4] Créer `API/cashbook/infra/TransactionSheet.java`, l'export dans `API/cashbook/domain/TransactionService.java` et les routes `POST /export.xlsx` et `/export.pdf` dans `API/cashbook/web/TransactionController.java` ; détail « Excel · 34 opérations » (dépend de T035, T043) (FR-008)
- [X] T045 [P] [US4] Créer `UI/data-list-export.ts` et l'intégrer à `UI/data-list.ts`
- [X] T046 [US4] Brancher l'export dans `CASH/cash.service.ts` et `CASH/cash-journal-desktop.ts` avec `saveBlob`, message d'échec et sélection conservée
- [X] T047 [US4] Ajouter les deux exports et leur trace au journal à `web/e2e/cash.spec.ts` (FR-008)

## Phase 7: Finitions

- [X] T048 [P] Mettre à jour `docs/reference/specification-technique-cjd.md` (modèle de liste, routes, exports) et noter dans `specs/013-caisse/spec.md` les décisions remplacées
- [X] T049 [P] Décrire dans `web/README.md` comment un lot convertit une liste et appelle les contrôles communs (FR-001, SC-001)
- [ ] T050 Lancer `./mvnw spotless:apply verify` dans `api/`, puis `npm run format`, `npm run build` et `npm test` dans `web/`
- [ ] T051 Lancer un par un `web/e2e/cash.spec.ts`, `operation-detail.spec.ts`, `receipt-viewer.spec.ts`, `closing.spec.ts`, `dashboard.spec.ts`, `navigation.spec.ts` et `widths.spec.ts`
- [ ] T052 Dérouler `specs/011.2-modele-listes-pc/quickstart.md` et comparer l'écran à `BO-PC-Caisse` et `BO-PC-Validation` ; chronométrer la recherche d'une opération parmi 5 000 (moins de 20 s) (SC-004)
- [ ] T053 Lancer `revue-spec`, `revue-securite`, `revue-a11y-rtl` et `verification-maquette` (mode A) ; corriger les points bloquants des trois premières, soumettre les écarts de la dernière au porteur de projet
- [ ] T054 Ouvrir la PR et suivre la CI jusqu'à `ci-ok` vert ; mettre à jour la carte Trello

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1. US2 et US3 dépendent de US1 ; elles modifient les mêmes fichiers et se suivent. US4 dépend de T035 (US3) pour l'export d'une sélection.
- Dans chaque story : tests, API, composant `ui`, état, écran, E2E.
- T003 et T004 avant T012 ; T016 à T018 avant T020 ; T043 avant T044.

### Parallel Example: User Story 1

```text
T007, T008, T009, T010, T011   # tests, fichiers distincts
T014, T015                     # composants sans dépendance entre eux
```

## Implementation Strategy

1. **MVP** : phases 1 à 3, puis arrêt et contrôle à la main de la Caisse.
2. US2 : la fiche remplace la page entière sur ordinateur.
3. US3, puis US4.
4. Un commit par tâche ou groupe cohérent ; une seule PR pour la spec.
