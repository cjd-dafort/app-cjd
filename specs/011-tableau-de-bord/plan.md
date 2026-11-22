# Implementation Plan: Tableau de bord et journal d'activité

**Branch**: `011-tableau-de-bord` | **Date**: 2026-11-01 | **Spec**: `specs/011-tableau-de-bord/spec.md`

## Summary

Un tableau de bord unique, servi par une requête API agrégée, qui calcule la liste « À faire » à partir de l'état réel des données et la filtre par rôle. Un journal d'activité conserve les actions de l'équipe. Les compteurs financiers viennent des modules de finance par leur interface publique.

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 ; TypeScript, Angular 22

**Primary Dependencies**: Spring Data JPA, Flyway ; Spring Modulith pour les interfaces publiques

**Storage**: PostgreSQL (table `journal_activite`) ; pas de compteur stocké, tout est calculé à la lecture

**Testing**: JUnit et Testcontainers (API), Vitest, Playwright (mobile et desktop)

**Target Platform**: backoffice (mobile et desktop, installable selon SPEC 018)

**Project Type**: web (monorepo `api/` et `web/`)

**Performance Goals**: tableau de bord chargé en moins d'une seconde sur mobile (SC-001), une seule requête

**Constraints**: le filtrage par rôle est appliqué par l'API ; l'interface ne fait que masquer

**Scale/Scope**: quelques milliers d'entrées de journal par an

## Constitution Check

- Maquettes mobile (barre d'onglets) et desktop (menu latéral) livrées ensemble.
- Bilingue : libellés et dates relatives en FR (FR-004).
- Modularité : le paquet `dashboard` lit les autres modules par leurs interfaces publiques, sans accès direct à leurs tables.
- Aucune dépendance nouvelle.

## Project Structure

```text
api/src/main/java/mr/cjd/site/dashboard/
├── api/                          # interface publique : enregistrer une activité
└── internal/                     # requête agrégée, journal, filtrage par rôle
api/src/main/resources/db/migration/V0NN__journal_activite.sql
web/projects/admin/src/app/pages/dashboard/     # accueil mobile et PC
web/projects/ui/                                # composants partagés (liste « À faire », fil d'activité)
```

**Structure Decision** : paquet `dashboard` séparé ; chaque module qui crée un élément « À faire » ou une activité appelle l'interface publique du journal.

## Complexity Tracking

Aucune violation à justifier.
