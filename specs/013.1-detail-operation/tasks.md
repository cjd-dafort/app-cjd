# Tasks: Détail d'une opération et annulation

## Phase 1 — API

- [x] T001 Tests d'abord : `OperationDetailTests.java` (numéro, historique, 7 jours, annulation, immuabilité, 401/403)
- [x] T002 Migration `V013_4__operation_number_history.sql`
- [x] T003 Numéro dans `CashTransaction`, règle des 7 jours, changements dans `TransactionService`
- [x] T004 `TransactionDetail` : `number`, `reversalLabel`, `history[].changes` ; « à corriger » du tableau de bord

## Phase 2 — Backoffice (US1)

- [x] T005 [US1] Tests Vitest des scénarios 1 à 3 dans `transaction-detail.spec.ts`
- [x] T006 [US1] `cash.models.ts`, `transaction-detail.ts/.html` : disposition des planches, dialogue d'annulation
- [x] T007 [US1] Original barré dans le journal (`cash-page.html`)
- [x] T008 [US1] E2E `web/e2e/operation-detail.spec.ts` (mobile et desktop) ; ajuster `cash.spec.ts`

## Phase 3 — Clôture

- [x] T009 Vérifications complètes, commits, PR
