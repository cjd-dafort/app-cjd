# Implementation Plan: Contrôle de caisse et clôture du mois

**Branch**: `013.3-controle-cloture` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

## Summary

La SPEC 013 n'a livré ni le contrôle ni la clôture. On étend le module `cashbook` : deux tables, une garde en base, cinq
routes et un écran `/cash/closing`.

## Technical Context

Java 25 / Spring Boot 4.1 / Spring Modulith ; Angular 22 (`admin`) ; JUnit + Testcontainers, Vitest, Playwright. Aucune
dépendance ajoutée.

## Constitution Check

- Bilingue : écran du backoffice en français ; catégories d'écart en FR et AR. OK
- Mobile et desktop : deux planches, un seul gabarit. OK
- Rien d'inventé : aucun chiffre de la maquette repris. OK
- Sécurité : lecture et contrôle ADMIN + TREASURER, clôture ADMIN (URL et `@PreAuthorize`). OK
- Modules : `members` implémente `cashbook::api` (`DueReceiptChecks`), pas de cycle. OK

## Décisions

- **R-01 Écart en attente** : `cash_transaction.count_gap` autorise une recette « À valider », réservée aux écarts.
- **R-02 Fermeture** : une date est fermée si elle précède la fin du dernier mois clôturé. Le service la refuse avec un
  message ; un déclencheur SQL la refuse aussi (FR-004, API N-1).
- **R-03 Concurrence** : verrou consultatif PostgreSQL, partagé pour une saisie, exclusif pour la clôture. Le contrôle
  verrouille le compte et compare le solde vu par l'écran.
- **R-04 Totaux** : même règle que le journal (validées, hors contre-passations) ; le solde de fin de mois suit la règle
  des soldes de l'écran Caisse, comptes actifs.
- **R-05 Reçus** : `DueReceiptChecks` renvoie, parmi des recettes, celles sans reçu établi.

## Structure

- `api/.../db/migration/V013_5__cash_count_month_closing.sql`
- `api/.../cashbook/{api,domain,infra,web}` ; `api/.../members/infra/DueReceiptChecksImpl`
- `web/projects/admin/src/app/pages/cash/closing-page.{ts,html,spec.ts}`, `cash-page`, `transaction-detail`, `app.routes.ts`
- `web/e2e/closing.spec.ts`, `widths.spec.ts`
