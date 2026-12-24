# Feature Specification: CI plus rapide à couverture égale

**Feature Branch**: `028-optimisation-ci` | **Created**: 2026-12-24 | **Status**: Implemented, à mesurer sur GitHub

**Input**: « CI optimisation : comment passer sous 1 minute ». Décisions de l'utilisateur : tout s'exécute à chaque
push ; exécuteurs hébergés par GitHub.

## Contexte

Dernière CI verte (2026-12-05) : 1 175 s, dont 868 s d'E2E. Sous 1 minute n'est pas atteignable avec cette couverture.
Aucune interface : pas de planche.

## User Story 1 — Retour de CI en quelques minutes (P1)

1. **Given** une pull request, **When** je pousse un commit, **Then** tous les tests d'avant s'exécutent.
2. **Given** une exécution en cours, **When** je pousse de nouveau, **Then** l'ancienne est annulée.
3. **Given** un changement limité à la documentation, **When** je pousse, **Then** la CI ne démarre pas.
4. **Given** une étiquette de version, **When** la release appelle la CI, **Then** tout s'exécute, sans filtre.

## Exigences

- **FR-001** : aucun test retiré ni seuil abaissé (JUnit, Vitest, garde-fous, Playwright, Lighthouse, infra).
- **FR-002** : l'API et le front sont construits une fois et réutilisés par les E2E et Lighthouse.
- **FR-003** : les lots de tests de l'API contiennent chaque classe exactement une fois (vérifié en CI).
- **FR-004** : E2E et Lighthouse portent sur le code construit.
- **FR-005** : un changement de contrat (`specs/**/contracts/*.yaml`) relance la CI.

## Critères de succès

- **SC-001** : CI complète verte en 5 minutes au plus (à mesurer).

## Hors périmètre

- Déblocage de la facturation GitHub (action du propriétaire du compte).
