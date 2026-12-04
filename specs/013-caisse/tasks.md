# Tasks: Caisse : comptes et opérations

**Input**: `specs/013-caisse/` (spec.md, plan.md, research.md, data-model.md, contracts/cashbook-api.yaml, quickstart.md)

**Tests** : requis (constitution IX, CLAUDE.md : chaque scénario d'acceptation devient un test). Écrire le test, le voir échouer, puis implémenter.

Chemins : `API = api/src/main/java/mr/cjd/site`, `TEST = api/src/test/java/mr/cjd/site`, `ADMIN = web/projects/admin/src/app`, `UI = web/projects/ui/src/lib`.

## Format : `[ID] [P?] [Story] Description`

---

## Phase 1 : Setup

- [x] T001 Glossaire à jour (fait au plan) : vérifier que chaque identifiant de `data-model.md` figure dans `docs/glossary.md`
- [x] T002 [P] Créer le module `API/cashbook/package-info.java` (`@ApplicationModule`, dépendances autorisées `auth::api`, `settings::api`, `media::api`, `common`) et les paquets `domain`, `infra`, `web`
- [x] T003 [P] Activer `spring.flyway.out-of-order: true` dans `api/src/main/resources/application.yml` avec un commentaire renvoyant à research R-13

## Phase 2 : Fondations (bloquantes)

- [x] T004 Migration `api/src/main/resources/db/migration/V013__cashbook.sql` : contrainte `users_role_check` étendue à `TREASURER` ; tables `cash_account`, `cash_category`, `cash_receipt`, `cash_transaction` exactement comme `data-model.md` (`CHECK (amount > 0)`, `CHECK (target_account_id <> account_id)`, `type IN ('INCOME','EXPENSE','TRANSFER')`, `status IN ('PENDING','VALIDATED','REJECTED','CANCELLED')`, `reversal_of_id` unique, `version`) ; index ; déclencheur `cash_transaction_guard` (R-04) ; catégories initiales (R-11)
- [x] T005 [P] Test de migration `TEST/migration/MigrationV013Tests.java` : rejouée sur base vide, catégories initiales présentes, contraintes actives
- [x] T006 [P] Test d'immuabilité SQL `TEST/cashbook/CashImmutabilityTests.java` : `UPDATE` d'une ligne `VALIDATED` ou `CANCELLED` refusé, `DELETE` toujours refusé, transition `VALIDATED → CANCELLED` permise (SC-004)
- [x] T007 Rôle `TREASURER` dans `API/auth/domain/Role.java` ; vérifier invitation et changement de rôle (`UserManagementService`) ; test `TEST/auth/TreasurerRoleTests.java` (invitation d'un trésorier, session avec `ROLE_TREASURER`, 403 sur `/api/admin/news`, `/api/admin/media`, `/api/admin/messages`, `/api/admin/settings`, `/api/admin/users`)
- [x] T008 [P] Extraire `API/common/CsvWriter.java` (BOM, `;`, CRLF, RFC 4180, neutralisation `= + - @`) depuis `API/messages/infra/MessageCsvWriter.java`, qui l'utilise ; tests existants de l'export des messages verts
- [x] T009 [P] `API/settings/api/SettingsApi.java` : `Optional<String> donationNumber(String accountType)` (`BANKILY` → `DONATION_BANKILY`, `MASRVI` → `DONATION_MASRVI`, vide si au repère) + implémentation et test dans `TEST/settings/`
- [x] T010 `API/media/api/PrivateDocuments.java` + `StoredDocument.java` (`store(folder, InputStream)`, `read(key)`, `delete(key)`) ; implémentation `API/media/infra/PrivateDocumentStore.java` : 15 Mo max (413), type réel JPEG/PNG/WebP via `FileCheck` ou PDF (`%PDF-`), sinon 415 « Formats acceptés : photo (JPEG, PNG, WebP) ou PDF » ; photo : orientation EXIF appliquée puis réencodage JPEG (métadonnées et GPS retirés) ; PDF inchangé ; clé `private/receipts/{aaaa}/{mm}/{uuid}.{jpg|pdf}` (R-06)
- [x] T011 [P] Test `TEST/media/PrivateDocumentsTests.java` : photo avec EXIF GPS → JPEG sans GPS et orientée ; PDF conservé ; SVG et 16 Mo refusés ; `MediaCleanup` ne supprime pas `private/receipts/…`
- [x] T012 Entités et dépôts : `API/cashbook/domain/{CashAccount,AccountType,CashCategory,CategoryDirection,CashTransaction,TransactionType,TransactionStatus,CashReceipt,FiscalYear,Warning}.java`, `API/cashbook/infra/{CashAccountRepository,CashCategoryRepository,CashTransactionRepository,CashReceiptRepository}.java` ; règles dans les entités (`validate(actor, clock)`, `reject`, `cancel`, `edit`), `@Version`
- [x] T013 `API/cashbook/infra/CashBookAuthorizations.java` (`SecurityCustomization`) : `/api/admin/cashbook/**` → `ADMIN` ou `TREASURER` ; `…/transactions/*/validate`, `…/reject`, `…/cancel`, `POST|PATCH|DELETE …/categories/**` → `ADMIN`
- [x] T014 [P] Test `TEST/cashbook/CashBookAuthorizationTests.java` : chaque route du contrat → 401 sans session, 403 pour un éditeur ; routes ADMIN → 403 pour un trésorier (SC-003) ; aucune route `/api/public/**` ne renvoie de donnée de caisse (FR-013)
- [x] T015 `API/cashbook/infra/TransactionQueries.java` : soldes par compte (formule de `data-model.md`), total des comptes actifs, nombre et montant des dépenses `PENDING`
- [x] T016 [P] Test d'invariant `TEST/cashbook/CashBalancePropertyTests.java` : jeux aléatoires d'opérations (recettes, dépenses validées/rejetées/en attente, transferts, annulations) → solde = ouverture + recettes − dépenses ± transferts (SC-002)
- [x] T017 [P] Front : `Role` étendu à `'TREASURER'` dans `ADMIN/auth/auth.models.ts` ; `roleGuard` (`ADMIN/auth/role.guard.ts`) : un administrateur passe toujours ; tests `role.guard.spec.ts`
- [x] T018 Front : `roleGuard('EDITOR')` sur les routes éditoriales de `ADMIN/app.routes.ts` (accroche, constat, actions, actualités, bureau, à propos, messages) pour qu'un trésorier n'y entre pas ; libellé du rôle dans `ADMIN/layout/navigation.ts` (`Trésorier`) ; tests `navigation.service.spec.ts` (barre d'onglets du trésorier : Accueil, Caisse, Plus) ; l'accueil (`ADMIN/pages/home/`) n'appelle aucune API éditoriale pour un trésorier (aucun 403 affiché) et lui propose l'accès à la caisse
- [x] T019 Front : `ADMIN/pages/settings/users/` : choix « Trésorier » à l'invitation et au changement de rôle (menu de rôle au lieu du simple basculement admin/éditeur), pastille de rôle ; tests `users.*.spec.ts`
- [x] T020 [P] Composants `UI/amount/` (`ui-amount` : entier formaté « 12 500 MRU », signe et couleur selon le sens, `tabular-nums`), `UI/status-pill/` (`ui-status-pill` : À valider, Validée, Rejetée, Annulée, jetons de couleur existants), `UI/choice-chips/` (`ui-choice-chips` : `role="radiogroup"`, puces ≥ 44 px, clavier flèches) ; exports `web/projects/ui/src/public-api.ts` ; tests Vitest + axe
- [x] T021 Front : `ADMIN/pages/cash/cash.models.ts` et `cash.service.ts` (appels du contrat, gestion du 409 `warnings`) ; test `cash.service.spec.ts` ; entrée `cash` livrée dans `navigation.ts` (rôles `ADMIN`, `TREASURER`) ; route `/cash` avec `roleGuard('TREASURER')` dans `app.routes.ts`

**Checkpoint** : `./mvnw verify` et `npm run build && npm test` verts ; le trésorier se connecte et ne voit que l'accueil et la caisse.

## Phase 3 : US1 — Comptes de trésorerie (P1) 🎯 MVP

**Objectif** : créer, renommer, désactiver ou supprimer les comptes et voir les soldes. **Test indépendant** : « Espèces » à 5 000 MRU affiché.

- [x] T022 [P] [US1] Test `TEST/cashbook/CashAccountTests.java` : création (nom 1–60, unique, type, solde d'ouverture ≥ 0) visible avec son solde ; rappel du numéro Bankily/Masrvi ; total ; désactivation d'un compte avec opérations ; suppression refusée (409) avec opérations et permise sans ; solde d'ouverture figé après la première opération (FR-016)
- [x] T023 [US1] `API/cashbook/domain/AccountService.java` et `API/cashbook/web/AccountController.java` + `dto/` : `GET|POST /accounts`, `PATCH|DELETE /accounts/{id}`, `ActivityPerformed` (`CASH_ACCOUNT`)
- [x] T024 [US1] Écran `ADMIN/pages/cash/cash-page.{ts,html}` : en-tête « Caisse » + exercice, carte « Disponible au total », comptes (mobile : grille 2 colonnes filtrante, `aria-pressed` ; desktop : rangée d'indicateurs), bannière « N dépenses à valider », boutons Recette / Dépense / Transfert (planches BO-Mobile-Caisse, BO-PC-Caisse)
- [x] T025 [US1] `ADMIN/pages/cash/accounts-dialog.{ts,html}` (`bo-form-dialog`) : créer et modifier un compte, désactiver, supprimer avec confirmation, numéro des paramètres en lecture seule ; tests `cash-page.spec.ts`, `accounts-dialog.spec.ts`

## Phase 4 : US2 — Enregistrer une recette (P1)

**Test indépendant** : don de 2 000 sur Bankily → solde +2 000.

- [x] T026 [P] [US2] Test `TEST/cashbook/IncomeAndExpenseTests.java` (recettes) : recette `VALIDATED` à la création, solde augmenté ; montant 0, négatif ou décimal (`12.5` dans le JSON) → 400 « Le montant doit être un nombre entier de MRU supérieur à 0 » ; date future → 400 ; catégorie « Cotisation » (`DUE`) ou de sens dépense → 400 ; compte inactif → 400 ; doublon → 409 `DUPLICATE`, accepté avec `confirmedWarnings`
- [x] T027 [US2] `API/cashbook/domain/TransactionService.java` (création d'opération) + `API/cashbook/web/TransactionController.java` (`POST /transactions`) + `dto/TransactionInput` (montant lu en `long` strict : décimal refusé) + avertissements (R-07) + `ActivityPerformed`
- [x] T028 [US2] `ADMIN/pages/cash/transaction-form.{ts,html}` : formulaire en une colonne (BO-Mobile-Operation) : type (puces `ui-choice-chips`, `radiogroup`), montant en grand avec `inputmode="numeric"`, date, compte (`ui-choice-chips`), catégorie (catégories `selectable` du sens), libellé, payeur facultatif, justificatif facultatif ; bouton fixe « Enregistrer la recette » ; desktop : panneau latéral ; boîte de confirmation pour les avertissements ; erreurs sous les champs, focus sur la première ; test `transaction-form.spec.ts`

## Phase 5 : US3 — Dépense avec justificatif (P1)

**Test indépendant** : photo d'un reçu + dépense de 1 500 → « À valider », solde inchangé.

- [x] T029 [P] [US3] Test `TEST/cashbook/ReceiptTests.java` : `POST /receipts` (photo, PDF) → 201 ; lecture `GET /receipts/{id}` avec `Cache-Control: private, no-store`, `nosniff` ; sans session 401, éditeur 403 ; non rattaché depuis 24 h → supprimé par `ReceiptCleanup` ; rattaché → conservé
- [x] T030 [P] [US3] Test `TEST/cashbook/IncomeAndExpenseTests.java` (dépenses) : dépense avec `receiptId` → `PENDING`, solde inchangé ; sans `receiptId` → 400 « Joignez un justificatif » ; bénéficiaire 1–100 obligatoire ; justificatif déjà rattaché à une autre opération → 400
- [x] T031 [US3] `API/cashbook/web/ReceiptController.java`, `API/cashbook/infra/ReceiptCleanup.java` (`@Scheduled`, nuit), rattachement dans `TransactionService`
- [x] T032 [US3] Formulaire : mode Dépense, champ « Payé à », justificatif obligatoire : `<input type="file" accept="image/*,application/pdf" (sans `capture`, pour laisser choisir un PDF : revue a11y)>`, envoi immédiat avec progression, vignette, « Reprendre » / « Retirer », en cas d'échec réseau message + bouton « Réessayer » sans perdre la saisie ; test `transaction-form.spec.ts` (échec simulé puis réessai)

## Phase 6 : US4 — Valider ou rejeter une dépense (P1)

**Test indépendant** : le trésorier saisit, l'administrateur valide, le solde baisse.

- [x] T033 [P] [US4] Test `TEST/cashbook/ValidationTests.java` : validation par un admin → `VALIDATED`, solde diminué, `decided_by`/`decided_at` ; rejet sans motif → 400, avec motif → `REJECTED`, solde inchangé, motif lu par le trésorier ; auteur admin → 403 « Une autre personne doit valider » ; trésorier → 403 ; solde rendu négatif → 409 `NEGATIVE_BALANCE` puis accepté confirmé
- [x] T034 [P] [US4] Test `TEST/cashbook/CashConcurrencyTests.java` : deux validations simultanées → une seule réussit, l'autre 409 « Déjà traitée »
- [x] T035 [US4] `POST /transactions/{id}/validate`, `…/reject` dans `TransactionController` + service ; `ActivityPerformed` ; traduction de `ObjectOptimisticLockingFailureException` en 409 « Déjà traitée »
- [x] T036 [US4] `ADMIN/pages/cash/transaction-detail.{ts,html}` (BO-Mobile-Validation) : montant, libellé, lignes de détail, justificatif affiché sans quitter l'écran (image agrandissable, PDF dans un cadre), barre d'actions Refuser / Valider pour `canDecide`, motif obligatoire au refus, bandeaux d'état « Validée par… » / « Rejetée » avec motif ; desktop : colonne de droite ; file « À valider » = journal filtré `PENDING` depuis le bandeau `#pending-banner` (pas d'écran `validation-queue` séparé) ; tests `transaction-detail.spec.ts`, `cash-page.spec.ts`

## Phase 7 : US5 — Transfert entre deux comptes (P1)

**Test indépendant** : 10 000 d'Espèces vers Banque, total inchangé.

- [x] T037 [P] [US5] Test `TEST/cashbook/TransferTests.java` : transfert `VALIDATED`, source −, destination +, total inchangé, une transaction ; source = destination → 400 ; solde source négatif → 409 puis accepté confirmé ; compte inactif → 400
- [x] T038 [US5] Transfert dans `TransactionService` (sans catégorie, `targetAccountId` obligatoire) ; formulaire : mode Transfert avec « Depuis » / « Vers » (`ui-choice-chips`, compte source exclu de la destination) ; test `transaction-form.spec.ts`

## Phase 8 : US6 — Journal et export (P1)

**Test indépendant** : filtrer sur un compte et une période, exporter ; le CSV contient les lignes affichées.

- [x] T039 [P] [US6] Test `TEST/cashbook/JournalTests.java` : tri du plus récent au plus ancien ; filtres période, compte (source ou destination), catégorie, type, statut ; pagination ; détail avec historique (création, modification, décision, annulation, noms sans e-mail) ; export CSV = lignes filtrées, BOM, `;`, formules neutralisées, `ActivityPerformed` `CASH_EXPORT`
- [x] T040 [US6] `GET /transactions`, `GET /transactions/{id}`, `GET /transactions/export.csv` dans `TransactionController` ; `TransactionQueries` (journal) ; `API/cashbook/infra/TransactionCsv.java` (colonnes R-10)
- [x] T041 [US6] Journal dans `cash-page` : mobile « Dernières opérations » (liste avec pastille, ouvre le détail), desktop tableau Date / Libellé / Catégorie · compte / Montant / Statut / justificatif, filtres période (mois, exercice), compte, catégorie, type, statut, pied « N opérations · solde de la sélection », bouton « Exporter en Excel » ; test `cash-page.spec.ts`

## Phase 9 : US7 — Corriger sans rien effacer (P2)

**Test indépendant** : annuler une recette validée, le solde revient, les deux lignes restent.

- [x] T042 [P] [US7] Test `TEST/cashbook/CancelTests.java` : annulation (admin, motif) → original `CANCELLED`, contre-passation `VALIDATED` liée, solde revenu ; sans motif → 400 ; trésorier → 403 ; contre-passation, dépense `PENDING` ou déjà annulée → 409 ; `PUT` et `DELETE` d'une opération validée → 409 / 405 ; modification d'une dépense `PENDING` ou `REJECTED` par son auteur → `PENDING`, par un autre → 403
- [x] T043 [US7] `POST /transactions/{id}/cancel`, `PUT /transactions/{id}` (dépense non validée, auteur) dans le contrôleur et le service ; `ActivityPerformed`
- [x] T044 [US7] Détail : bouton « Annuler l'opération » (administrateur, `canCancel`) avec motif ; lien vers la contre-passation ; bouton « Modifier » pour l'auteur d'une dépense en attente ou rejetée (formulaire prérempli) ; tests

## Phase 10 : Catégories (FR-009, transverse)

- [x] T045 [P] Test `TEST/cashbook/CategoryTests.java` : création (ADMIN, `name_fr`/`name_ar` 1–60, sens), renommage, désactivation ; suppression refusée si utilisée ; trésorier lit mais ne modifie pas
- [x] T046 `API/cashbook/web/CategoryController.java` + service ; `ADMIN/pages/cash/categories-dialog.{ts,html}` (administrateur) ; tests

## Phase 11 : Finitions

- [x] T047 [P] E2E `web/e2e/cash.spec.ts` (mobile 390 px ET desktop 1440 px) : le trésorier crée un compte, saisit une dépense avec photo, l'administrateur la valide, le solde baisse ; transfert ; export ; aucun défilement horizontal de 360 à 1920 px — écrit ; **à exécuter** sur la pile de développement (non lancé dans la session d’implémentation)
- [x] T048 [P] Lighthouse `/admin/cash` en profils « mobile 4G lente » et « desktop » : LCP < 2,5 s, accessibilité ≥ 95 (`npm run lighthouse`, constitution) — audit prêt : `web/e2e/admin-lighthouse.spec.ts` (`npm run lighthouse:admin`, session ouverte par Playwright) ; **reste à l'exécuter** sur la pile de développement — mesuré le 2026-12-03 : accessibilité 100, LCP desktop ≈ 0,7 s ; LCP mobile 2,9 s (> 2,5 s) → T061 — fermé le 2026-12-04 avec T061 (`npm run lighthouse:admin` vert)
- [x] T049 [P] Données de démonstration : comptes et opérations de démo dans `scripts/seed-demo.mjs` (libellés visiblement fictifs, jamais en production)
- [x] T050 Vérifier `ModulesTests` (frontières Modulith), `./mvnw spotless:apply`, `./mvnw verify`, `npm run format`, `npm run build && npm test`
- [x] T051 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` sur le diff ; corriger les points bloquants
- [x] T052 Dérouler `quickstart.md` ; compte rendu (hypothèses, `[À CONFIRMER]`, maquette lue en copie de secours) — fait le 2026-12-03 (voir `quickstart.md`, « Exécution »)

### Suite des revues et des clarifications du 2026-12-02

- [x] T053 [P] [US3] Justificatifs (revue de sécurité) : migration `api/src/main/resources/db/migration/V013_1__cash_receipt_retention.sql` (colonne `replaced_from` uuid null FK `cash_transaction` ; déclencheur `cash_receipt_guard` : « `DELETE` refusé dès que `transaction_id` ou `replaced_from` est renseigné ; changement de `transaction_id` refusé si l'opération liée est `VALIDATED` ou `CANCELLED` ») ; `TransactionService.receiptFor` avec le type en base et `uploaded_by` = auteur ; purge qui compte les suppressions réelles ; tests `ReceiptTests` (type forgé, justificatif d'autrui, justificatif remplacé conservé)
- [x] T054 [P] Catégorie système `DUE` non modifiable par `PATCH /categories/{id}` (409) dans `api/src/main/java/mr/cjd/site/cashbook/domain/CategoryService.java` ; test `CategoryTests`
- [x] T055 [P] Limite `request_body max_size 17MB` sur `/api/admin/cashbook/receipts` dans `infra/Caddyfile`
- [x] T056 [P] Accessibilité (revue a11y) dans `web/projects/admin/src/app/pages/cash/` : barre de décision à `bottom-[var(--tabbar-h)]`, erreur du solde d'ouverture reliée par `aria-describedby`, confirmation avant suppression d'une catégorie (test `categories-dialog.spec.ts`), focus restitué à la fermeture des blocs, pagination en `aria-disabled`, `role="status"` sur `#journal-footer`, envoi bloqué pendant le téléversement, statut « Rejetée » partout
- [x] T057 [P] [US2] Test du cas limite « opération datée d'un exercice passé : acceptée, rattachée à l'exercice de sa date » dans `api/src/test/java/mr/cjd/site/cashbook/IncomeAndExpenseTests.java` (revue spec, mineur 6) ; exercice exposé dans le détail (`fiscalYear`, ligne « Exercice »)
- [x] T058 Exécuter `npm run e2e -- --grep caisse` (`web/e2e/cash.spec.ts`) sur la pile de développement, en 390 px et 1440 px ; `/cash/new` ajouté au balayage `web/e2e/widths.spec.ts` (fait) ; mesure SC-001 (< 2 min) ajoutée au parcours ; **reste l'exécution** (revue a11y, point 9) — exécuté le 2026-12-03 : 4/4 en 390 et 1440 px ; balayage vert après ajout d'un `h1` « Caisse » réservé aux lecteurs d'écran quand la saisie remplace le journal au téléphone
- [ ] T059 [À CONFIRMER] Planches desktop « Nouvelle opération » et « Validation » : relire l'artifact quand il est accessible et aligner `web/projects/admin/src/app/pages/cash/cash-page.html` (panneau latéral) ; libellés BO-PC-Caisse non repris (spec, *Assumptions*)
- [x] T060 [P] [US4] Version obligatoire pour valider, rejeter, annuler (`Decision`, `Reason`) et modifier (`PUT /transactions/{id}`) dans `api/src/main/java/mr/cjd/site/cashbook/domain/TransactionService.java` : absente → 400 « rechargez-la », périmée → 409 ; test `ValidationTests.decisionWithoutVersionIsRefused` ; aide `versioned()` dans `CashBookIntegrationTest`
- [x] T061 Réduire le LCP « mobile 4G lente » du backoffice sous 2,5 s sur `/cash` (2,9 s) : 84 % de délai de rendu (travail du thread principal 1,2 s contre 0,8 s pour le tableau de bord) ; pistes : différer le journal et les comptes après le premier rendu, alléger le morceau `cash-page` ; tableau de bord existant déjà à 2,4 s (marge faible pour tout le backoffice) — avancé le 2026-12-03, mesuré avec des données réalistes (2 comptes, 1 recette ; médiane de 3 passages comme `lighthouserc`) : LCP mobile `/cash` 2,9 → 2,50 s, `/cash/new` 2,9 → 2,52 s ; desktop 0,6 s ; accessibilité 100. Fait : bundle initial 536 → 367 ko (`ui` lue depuis ses sources), session sans bloquer le démarrage, écrans préchargés par `canMatch`, dialogues en `@defer`, filtres sans `@angular/forms`, lectures de comptes et catégories partagées entre la caisse et la saisie. Reste 2 à 20 ms : temps de rendu du processeur (réseau déjà parallèle) ; la mesure locale est en HTTP/1.1 sans TLS (production : Caddy, HTTP/2 + zstd) — **fait le 2026-12-04** : mesuré comme en production (HTTP/2 + TLS + zstd, `serve-admin-dist.mjs` sur 4443, comme Caddy) : mobile `/cash` 1,72 s, `/cash/new` 1,96 s ; desktop 0,47 s ; accessibilité 100 (l'écoute HTTP/1.1 locale donnait 2,50 et 2,52 s)

## Dépendances

- Phase 1 → Phase 2 (bloquante) → US1 → US2 → US3 → US4 ; US5 et US6 après US2 ; US7 après US4 ; Catégories après Phase 2 (T046 avant T028 côté front si l'on veut le dialogue, sinon catégories initiales suffisent).
- Front : T020 (composants `ui`) et T021 avant tous les écrans.

## Parallélisme

- Phase 2 : T005, T006, T008, T009, T011, T014, T016, T017, T020 en parallèle une fois T004 et T012 faits.
- Dans chaque story : le test API `[P]` s'écrit en parallèle du composant front.

## Stratégie

MVP = Phases 1–2 + US1 + US2 + US3 + US4 (comptes, recettes, dépenses justifiées et validées). Puis US5, US6, US7, catégories, finitions. Une PR unique pour la spec, commits par phase.
