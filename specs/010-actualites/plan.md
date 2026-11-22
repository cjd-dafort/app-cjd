# Implementation Plan: Actualités

**Branch**: `010-actualites` | **Date**: 2026-11-01 | **Spec**: `specs/010-actualites/spec.md`

## Summary

Un éditeur rédige des actualités bilingues (texte enrichi limité), les publie immédiatement ou les programme. Le site affiche les 3 dernières sur l'accueil et une page par actualité, avec aperçu de partage (Open Graph) correct.

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 (API) ; TypeScript, Angular 22 (site SSR et backoffice)

**Primary Dependencies**: Spring Data JPA, Flyway, Spring Scheduling, bibliothèque Markdown côté serveur déjà retenue pour le site (liste blanche)

**Storage**: PostgreSQL (table `actualite`), médias via SPEC 003

**Testing**: JUnit et Testcontainers (API), Vitest (front), Playwright (mobile et desktop)

**Target Platform**: site public (SSR) et backoffice (navigateurs récents, mobile et desktop)

**Project Type**: web (monorepo `api/` et `web/`)

**Performance Goals**: publication à la minute près (SC-003)

**Constraints**: aucun HTML libre ; bilingue à égalité ; RTL en propriétés logiques

**Scale/Scope**: quelques dizaines d'actualités par an

## Constitution Check

- Maquettes mobile et desktop livrées ensemble (planches « Actualités » du backoffice et du site).
- Bilingue : FR et AR pour titre, résumé, texte.
- Modularité : nouveau paquet `news` (module Spring Modulith) qui dépend de `media` (SPEC 003) par son API publique.
- Migrations : une nouvelle migration Flyway, sans modifier une migration commitée.
- Aucune dépendance nouvelle sans justification (le rendu Markdown réutilise l'outil déjà retenu pour le site).

## Project Structure

```text
api/src/main/java/mr/cjd/site/news/
├── api/                  # interface publique (lecture pour le site)
└── internal/             # entité, service, planificateur, contrôleurs
api/src/main/resources/db/migration/V0NN__actualites.sql
web/projects/admin/src/app/pages/news/          # liste, édition, aperçu de partage
web/projects/site/src/app/pages/news/           # accueil (3 dernières) et page par actualité
```

**Structure Decision** : un paquet `news` séparé de `site` ; la section d'accueil consomme l'API publique.

## Complexity Tracking

Aucune violation à justifier.
