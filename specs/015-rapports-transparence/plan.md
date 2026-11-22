# Implementation Plan: Rapports, subventions et transparence

**Branch**: `015-rapports-transparence` | **Date**: 2026-11-01 | **Spec**: `specs/015-rapports-transparence/spec.md`

## Summary

Un module `rapports`, en lecture seule sur `caisse` et `membres`, produit le bilan d'exercice, les rapports par subvention et l'état des cotisations, avec export CSV et impression. Il gère les subventions et le rattachement des opérations sans modifier les opérations validées. La synthèse publique est une copie figée, publiée volontairement.

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 ; TypeScript, Angular 22

**Primary Dependencies**: Spring Data JPA, Flyway, Spring Modulith ; aucune bibliothèque PDF

**Storage**: PostgreSQL (`subvention`, `rattachement_operation`, `synthese_publique` avec colonne `jsonb` pour version publiée et brouillon) ; convention dans `prive/`

**Testing**: JUnit et Testcontainers (totaux, annulations neutralisées, synthèse figée, absence de données nominatives), Playwright (mobile et desktop, impression)

**Target Platform**: backoffice mobile et desktop ; site public (section « Transparence »)

**Project Type**: web (monorepo `api/` et `web/`)

**Performance Goals**: bilan de 500 opérations en moins de 3 secondes (SC-001)

**Constraints**: aucune donnée nominative ni justificatif dans `/api/public/**` (FR-007) ; cache de 60 secondes sur l'endpoint public (FR-008)

**Scale/Scope**: un exercice à la fois, quelques milliers d'opérations

## Constitution Check

- Maquettes « BO Rapports » et section « Transparence » : mobile et desktop livrés ensemble.
- Immuabilité : le rattachement est une table séparée ; aucune ligne `operation` validée n'est modifiée (SPEC 013).
- Aucune dépendance PDF : impression par feuille de style `@media print`, conformément au plan technique (SPEC 015).

## Project Structure

```text
api/src/main/java/mr/cjd/site/rapports/
├── api/                 # lecture publique de la synthèse publiée
└── internal/            # subventions, rattachements, agrégats, synthèse, export CSV
api/src/main/resources/db/migration/V0NN__rapports.sql
web/projects/admin/src/app/pages/rapports/          # bilan, subvention, cotisations, transparence
web/projects/site/src/app/pages/transparence/       # section affichée seulement si l'API répond 200
```

**Structure Decision** : module `rapports` en lecture seule sur `caisse` et `membres` ; le site ne lit que `GET /api/public/transparence`.

## Complexity Tracking

Aucune violation à justifier.
