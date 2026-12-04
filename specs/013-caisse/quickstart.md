# Quickstart : vérifier la caisse (SPEC 013)

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d      # PostgreSQL, Mailpit
cd api && ./mvnw spring-boot:run                   # applique V013__cashbook.sql
cd web && npm run start:admin                      # http://localhost:4300/admin/
```

Deux comptes : un administrateur A, un trésorier T (inviter T depuis Réglages › Utilisateurs avec le rôle « Trésorier »), et un second administrateur B pour valider les saisies de A.

## Parcours à vérifier

| # | Action | Résultat attendu | Réf. |
|---|---|---|---|
| 1 | T crée le compte « Espèces » (type espèces, solde d'ouverture 5 000) | La Caisse affiche 5 000 MRU sur Espèces et au total | US1 |
| 2 | T crée le compte Bankily | Le numéro Bankily des paramètres est rappelé (ou rien s'il est au repère) | US1-2 |
| 3 | T enregistre une recette « Don » de 2 000 sur Bankily | Solde Bankily +2 000, statut « Validée » | US2, FR-014 |
| 4 | T saisit 12,5 / 0 / −3 ou une date de demain | Refus avec le message de la spec | US2-2, US2-3 |
| 5 | T, au téléphone (390 px), photographie un reçu et enregistre une dépense de 1 500 | « À valider », solde inchangé | US3, SC-001 |
| 6 | Couper le réseau pendant l'envoi de la photo | « Réessayer » apparaît, le formulaire reste rempli | US3-3 |
| 7 | T ouvre « Validation » | Liste visible, aucun bouton de décision ; `POST …/validate` → 403 | US4-5 |
| 8 | A valide la dépense | « Validée », solde −1 500, nom et date enregistrés | US4-2 |
| 9 | A saisit une dépense puis tente de la valider | « Une autre personne doit valider » ; B peut la valider | US4-4 |
| 10 | A rejette une dépense sans motif, puis avec motif | Refus sans motif ; ensuite « Rejetée », motif visible par T ; T la corrige → « À valider » | US4-3, US7-3 |
| 11 | T transfère 10 000 d'Espèces vers Banque alors qu'Espèces a 5 000 | Avertissement solde négatif, enregistrement après confirmation ; total inchangé | US5 |
| 12 | Journal : filtrer sur Bankily et le mois, exporter | Le CSV contient les lignes affichées ; l'export figure au journal d'activité | US6, FR-011 |
| 13 | A annule la recette du point 3 avec un motif | Original « Annulée », contre-passation visible, solde revenu à l'avant | US7-1 |
| 14 | Un éditeur ouvre `/admin/cash` ou appelle `/api/admin/cashbook/accounts` | Redirigé avec « accès refusé » ; API 403 | FR-008 |
| 15 | Ouvrir `/api/admin/cashbook/receipts/{id}` sans session | 401 ; aucun fichier sous `/media/private/…` | US3-4, FR-007 |
| 16 | A tente de rejeter une dépense qu'il a lui-même saisie | 403 « Une autre personne doit valider » | FR-005 (clarification) |
| 17 | Désactiver un compte qui a un solde | Le solde total baisse de ce solde ; la carte du compte le garde | US1-3 (clarification) |
| 18 | T corrige une dépense rejetée avec un nouveau justificatif, puis le passage nocturne tourne | L'ancien justificatif est conservé (`replaced_from`), jamais supprimé | R-05 (revue) |

## Tests automatisés

```bash
cd api && ./mvnw verify                    # JUnit + Testcontainers + Modulith (dont CashBook*Tests)
cd web && npm run build && npm test        # Vitest
cd web && npm run e2e -- --grep caisse     # Playwright, 390 px et 1440 px
```

Contrôles à surveiller : `CashBookAuthorizationTests` (401/403 sur toutes les routes), `CashBalancePropertyTests` (invariant de solde, SC-002), `CashImmutabilityTests` (UPDATE/DELETE SQL directs refusés, SC-004), `CashConcurrencyTests` (double validation → une seule), `ReceiptTests` (justificatif conservé, envoyeur seul, type pris en base).

## Exécution du 2026-12-03 (T052)

Pile de développement locale (PostgreSQL et Mailpit en conteneurs, API, backoffice, site). Chaque parcours est couvert par un test automatisé passé ce jour : `./mvnw verify` (vert), `npm test` (375 tests verts), E2E `cash.spec.ts` en 390 px et 1440 px (4/4), balayage des largeurs 360 à 1920 px (vert, `/cash/new` compris).

| # | Couvert par | Résultat |
|---|---|---|
| 1 | `CashAccountTests.createdAccountShowsItsOpeningBalanceAndTheTotal`, E2E | OK |
| 2 | `CashAccountTests.bankilyAccountRecallsTheNumberOfTheSettings`, `DonationNumberTests` | OK |
| 3 | `IncomeAndExpenseTests.incomeIsValidatedAtOnceAndRaisesTheBalance` | OK |
| 4 | `IncomeAndExpenseTests.amountMustBeAWholeNumberAboveZero`, `futureDateIsRefused` | OK |
| 5 | E2E mobile (photo, « À valider », solde inchangé, mesure SC-001 < 2 min), `expenseWithReceiptWaitsForValidation` | OK |
| 6 | `transaction-form.spec.ts` (« Réessayer » sans perte de saisie) | OK |
| 7 | `ValidationTests.treasurerSeesTheQueueWithoutDecisionButtons`, E2E (aucun bouton « Valider » pour le trésorier) | OK |
| 8 | `ValidationTests.adminValidatesAndTheBalanceDrops`, E2E (5 000 → 3 500) | OK |
| 9 | `ValidationTests.adminCannotValidateTheirOwnExpense` | OK |
| 10 | `ValidationTests.rejectNeedsAReasonAndLeavesTheBalance`, `CancelTests` (correction → « À valider ») | OK |
| 11 | `TransferTests`, E2E (transfert, deux soldes) | OK |
| 12 | `JournalTests.exportContainsTheFilteredRowsAndIsLogged`, E2E (filtre compte, CSV) | OK |
| 13 | `CancelTests` | OK |
| 14 | `CashBookAuthorizationTests.editorIsRefusedEverywhere`, E2E (éditeur redirigé) | OK |
| 15 | `ReceiptTests.photoAndPdfAreStoredPrivatelyAndReadWithoutCache` | OK |
| 16 | `ValidationTests.adminCannotValidateTheirOwnExpense` (rejet par l'auteur → 403) | OK |
| 17 | `CashAccountTests.accountWithTransactionsIsDeactivatedNotDeleted` (total diminué, carte inchangée) | OK |
| 18 | `ReceiptTests.replacedReceiptIsKeptAndNeverPurged` | OK |

Lighthouse du backoffice (`npm run lighthouse:admin`, build de production servi par `npm run serve:admin-dist` en HTTP/2 + TLS + zstd comme Caddy, caisse avec deux comptes et une recette, médiane de 3 passages), mis à jour le 2026-12-04 : accessibilité 100 partout ; LCP « mobile 4G lente » 1,72 s (`/cash`) et 1,96 s (`/cash/new`) ; desktop 0,47 s (T048, T061).

## Écrans sur ordinateur (2026-12-04, FR-017 à FR-019)

À 1440 px, en administrateur autre que l'auteur d'une dépense en attente :

1. `/cash` : panneau « À valider » à droite du journal (pastille « N · total MRU », « Pièce », « Refuser », « Valider ») ; pied « Solde du mois » ; export « Exporter (CSV, Excel) ».
2. « Valider » du panneau : le détail s'ouvre en page entière (fil « Caisse › À valider », « Refuser » / « Valider la dépense » dans l'en-tête, justificatif à droite avec « Ouvrir en grand ») ; valider ramène la pastille à « Validée » et met à jour le solde.
3. « Dépense » : la saisie s'ouvre en page entière (« Annuler » / « Enregistrer la dépense » dans l'en-tête, zone « Glissez une image ou un PDF ici », carte « Effet sur le compte ») ; « Annuler » ramène au journal, le focus sur son titre.

Couvert par `cash-page.spec.ts`, `transaction-form.spec.ts`, `transaction-detail.spec.ts` (Vitest et axe à 390 et 1440 px) et `web/e2e/cash.spec.ts`.

Lighthouse remesuré le 2026-12-04 après FR-017 à FR-019 (T073, mêmes conditions) : accessibilité 100 partout ; LCP « mobile 4G lente » 2,20 s (`/cash`, panneau et totaux du mois compris) et 2,11 s (`/cash/new`) ; desktop 0,57 s et 0,52 s. E2E `cash.spec.ts` verts en 390 et 1440 px (dont la saisie en page entière et la validation depuis le panneau) ; balayage 360–1920 px vert, `/cash/<id>` compris (T072).

