# Implementation Plan: Membres et cotisations

**Branch**: `014-membres-cotisations` | **Date**: 2026-11-01 | **Spec**: `specs/014-membres-cotisations/spec.md`

## Summary

Un module `membres` tient le registre des membres, le barème par exercice et les cotisations. Chaque paiement crée, dans la même transaction, une recette « cotisation » dans la caisse (SPEC 013). Le statut « À jour / Partiel / En retard » est calculé à la lecture. La relance passe par un lien WhatsApp prérempli.

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 ; TypeScript, Angular 22

**Primary Dependencies**: Spring Data JPA, Flyway, Spring Modulith ; extension `unaccent` de PostgreSQL pour la recherche

**Storage**: PostgreSQL (`membre`, `bareme_cotisation`, `cotisation`, `paiement_cotisation`)

**Testing**: JUnit et Testcontainers (statuts, égalité du total encaissé avec la caisse, rôles, absence de données dans l'API publique et les journaux), Vitest, Playwright (mobile et desktop)

**Target Platform**: backoffice mobile et desktop

**Project Type**: web (monorepo `api/` et `web/`)

**Performance Goals**: registre de 200 membres chargé et filtré en moins d'une seconde (SC-004)

**Constraints**: aucune donnée membre dans `/api/public/**` ni dans les journaux (FR-007) ; WhatsApp sans envoi automatique (FR-006)

**Scale/Scope**: quelques centaines de membres

## Constitution Check

- Maquette « BO Cotisations » : mobile et desktop livrés ensemble.
- Aucun paiement sans opération de caisse (FR-004), vérifié par test.
- Données personnelles : minimisation, exclusion du site public et des journaux.
- Aucune dépendance nouvelle (`unaccent` est une extension PostgreSQL standard).

## Project Structure

```text
api/src/main/java/mr/cjd/site/membres/
├── api/                 # interface publique (lecture des membres pour les cartes SPEC 021)
└── internal/            # registre, barème, cotisations, paiements, export CSV
api/src/main/resources/db/migration/V0NN__membres.sql
web/projects/admin/src/app/pages/membres/          # registre, fiche membre
web/projects/admin/src/app/pages/cotisations/      # écran Cotisations (compteurs, filtres, relance)
```

**Structure Decision** : module `membres` qui appelle `caisse` par son interface publique ; `cards` (SPEC 021) lira `membres` par son API publique.

## Complexity Tracking

Aucune violation à justifier.
