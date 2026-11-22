# Implementation Plan: Caisse : comptes et opérations

**Branch**: `013-caisse` | **Date**: 2026-11-01 | **Spec**: `specs/013-caisse/spec.md`

## Summary

Un module `caisse` tient les comptes de trésorerie, les recettes, dépenses et transferts en entiers MRU. Les dépenses ne diminuent le solde qu'après validation par un administrateur. Les opérations validées sont immuables ; toute correction passe par une contre-passation. Le rôle Trésorier est introduit.

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 ; TypeScript, Angular 22

**Primary Dependencies**: Spring Data JPA, Flyway, Spring Modulith ; aucune bibliothèque d'export (CSV écrit en flux)

**Storage**: PostgreSQL (`compte_tresorerie`, `categorie_operation`, `operation`, `justificatif`) ; justificatifs dans `prive/justificatifs/` (SPEC 003)

**Testing**: JUnit et Testcontainers (invariants de solde, immuabilité, rôles), tests de propriétés pour le solde, Playwright (saisie mobile 390 px puis validation)

**Target Platform**: backoffice mobile et desktop

**Project Type**: web (monorepo `api/` et `web/`)

**Performance Goals**: saisie d'une dépense avec photo en moins de 2 minutes (SC-001)

**Constraints**: montants en `BIGINT` MRU, jamais de `double` ; aucune donnée caisse dans `/api/public/**` (FR-013) ; justificatifs jamais servis par Caddy

**Scale/Scope**: quelques milliers d'opérations par an

## Constitution Check

- Maquettes « BO Caisse », « Nouvelle opération » et « Validation » : mobile et desktop livrés ensemble.
- Rôles : nouvelle migration sur `utilisateur` (valeur `TRESORIER`) ; API seule autorité, garde Angular en complément.
- Migrations : une migration dédiée à ce module.
- Aucune dépendance nouvelle (export CSV et impression sans bibliothèque).

## Project Structure

```text
api/src/main/java/mr/cjd/site/caisse/
├── api/                 # interface publique : enregistrer une recette « cotisation » (SPEC 014)
└── internal/            # comptes, opérations, validation, contre-passation, export CSV
api/src/main/resources/db/migration/V0NN__caisse.sql          # tables et déclencheur d'immuabilité
api/src/main/resources/db/migration/V0NN__role_tresorier.sql  # valeur TRESORIER
web/projects/admin/src/app/pages/caisse/                       # comptes, journal, saisie, validation
web/projects/admin/src/app/guards/                             # garde de rôle étendue au Trésorier
```

**Structure Decision** : un module `caisse` avec une interface publique, consommé par `membres` (SPEC 014) et `rapports` (SPEC 015).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Déclencheur SQL en plus du contrôle Java | Garantir l'immuabilité même par accès direct à la base | Un contrôle Java seul ne protège pas contre une requête directe (SC-004) |
