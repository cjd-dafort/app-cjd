# Implementation Plan: Modèle commun de saisie, confirmation et annulation

**Branch**: `011.3-modele-saisie` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

Protéger les saisies, expliquer les boutons désactivés, proposer « Annuler » 8 secondes et ordonner Échap, sous une forme réutilisable par les lots 030 à 037 ; l'appliquer aux Paramètres et à la Caisse. Côté API, l'annulation d'une validation (simple et groupée).

## Technical Context

**Language/Version**: Java 25 (Spring Boot 4.1) ; TypeScript, Angular 22
**Primary Dependencies**: Spring Modulith, Flyway ; Tailwind ; aucune nouvelle
**Storage**: PostgreSQL (une migration : garde d'immuabilité)
**Testing**: JUnit + Testcontainers ; Vitest + axe ; Playwright mobile et desktop
**Target Platform**: backoffice PWA, 360 à 1920 px
**Project Type**: application web (`api/`, `web/`)
**Constraints**: aucune page PC ne défile (NFR-08) ; `prefers-reduced-motion`
**Scale/Scope**: 2 écrans, 2 routes

## Constitution Check

| Principe | État |
|---|---|
| II Mobile et desktop | OK ; éléments non dessinés au téléphone notés (R-03, R-08) |
| IV Accessible | OK : annonces, focus, clavier |
| V Rien d'inventé | OK |
| VI Traçabilité | OK : annulation au journal |
| VII Sécurité | OK : route ADMIN, même personne, délai serveur, 401/403 testés |
| IX Testé | OK |

Après conception : inchangé.

## Project Structure

```text
api/src/main/java/mr/cjd/site/cashbook/{domain,web,infra}   # annulation de validation
api/src/main/java/mr/cjd/site/dashboard/domain/ActivityCatalog.java
api/src/main/resources/db/migration/V022_9__cash_validation_undo.sql
api/src/main/resources/db/migration/V022_10__cash_validation_undo_guard.sql
web/projects/ui/src/lib/toast/
web/projects/admin/src/app/shared/                          # toast, saisie protégée
web/projects/admin/src/app/layout/bo-shell.ts               # hôte du message
web/projects/admin/src/app/pages/{settings,cash}/
web/e2e/{settings,cash}.spec.ts
```

## Complexity Tracking

| Écart | Pourquoi | Alternative écartée |
|---|---|---|
| La garde d'immuabilité de la caisse (SPEC 013, FR-006) admet `VALIDATED → PENDING` | la spec d'entrée l'exige dans les 8 s ; transition limitée aux colonnes de décision, journalisée | contre-passation : deux écritures pour un clic de trop |
