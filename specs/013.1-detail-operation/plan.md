# Implementation Plan: Détail d'une opération et annulation

**Branch**: `013.1-detail-operation` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

## Summary

Étendre le détail d'opération de la SPEC 013 : numéro `OP-AAAA-NNNN`, historique avec anciennes et nouvelles valeurs,
modification limitée à 7 jours, originale barrée, confirmation d'annulation en boîte de dialogue, disposition des
planches `BO-Mobile-Operation-Detail` et `BO-PC-Operation-Detail`. Aucune nouvelle route.

## Technical Context

Java 25 / Spring Boot 4.1 (module `cashbook`), PostgreSQL 18 + Flyway, Angular 22 (`admin`). Tests JUnit /
Testcontainers, Vitest, Playwright mobile et desktop. Aucune dépendance ajoutée.

## Constitution Check

- Spec d'abord : oui. Mobile et desktop à égalité : les deux planches sont livrées ensemble.
- Rien d'inventé : aucune donnée de la maquette recopiée. Sécurité : droits de la SPEC 013 inchangés, règle des 7 jours
  appliquée côté serveur. Migration compatible N-1 (colonnes remplies par déclencheur).
- Aucune violation.

## Structure

- `api/…/db/migration/V013_4__operation_number_history.sql`
- `api/…/cashbook/{domain,infra,web}` : extension des classes existantes
- `web/projects/admin/src/app/pages/cash/` : `transaction-detail.*`, `cash.models.ts`, `cash-page.html`
