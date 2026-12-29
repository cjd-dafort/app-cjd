# Implementation Plan: Vues PC — contenu du site

**Branch**: `032-vues-contenu-site` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

## Summary

Mise à jour de sept vues ordinateur du backoffice, sur le code des SPEC 004, 005, 006, 010 et 003.1. Aucune table
nouvelle. Changements serveur : droits de l'éditeur, règles du constat, publication de l'accroche, ratios de cadrage.

## Technical Context

Java 25 / Spring Boot 4.1 (module `content`, `media`) ; Angular 22 (`admin`, `ui`) ; PostgreSQL, Flyway. Tests :
JUnit/Testcontainers, Vitest, Playwright (mobile et desktop). Aucune dépendance nouvelle.

## Constitution Check

- II (mobile et desktop) : **écart assumé** — les ajouts au téléphone des vues sont hors lot (planches mobiles
  inchangées ; plan approuvé). Sur ordinateur, les pages tiennent dans l'écran de 1180 × 760 à 1920 × 1080.
- V (rien d'inventé), VI (le bureau garde la main), VII (sécurité) : respectés ; l'élargissement aux éditeurs est
  couvert par des tests 401/403.

## Réutilisation

| Besoin | Existant |
|---|---|
| Listes (tableau, pagination, sélection, export) | `ui` `data-list`, `admin/shared/list` (SPEC 011.2) |
| Annulation, confirmations, saisie | `shared/undo-toast`, `bo-confirm-dialog`, `unsaved-changes` (011.3) |
| Ordre par poignée et clavier | `ui` `sortable-list` |
| Recadrage en page | `ui` `media-crop-page` (portrait, SPEC 033) : à généraliser au cadre rectangulaire |
| Coque liste + fiche | écrans des SPEC 031 et 033 |

## Phases (ordre de livraison)

1. **Serveur P1** : droits de l'éditeur (accroche, constat, aperçus) ; constat à 4 résultats et publication bloquée si
   à confirmer ; publication de l'accroche (mot en or, 220 caractères).
2. **004.2** page d'accueil avec aperçu en direct (composant du site public).
3. **005.1** constat.
4. **006.1** liste des actions.
5. **006.2** historique, **010.3** actualités.
6. **Ratios** de cadrage puis **004.3** et **006.4**.

## Project Structure

`api/src/main/java/mr/cjd/site/{content,media}`, `web/projects/admin/src/app/pages/{home-page,findings,actions,news}`,
`web/projects/ui/src/lib/{media-crop,media-picker}`, `web/e2e/`.
