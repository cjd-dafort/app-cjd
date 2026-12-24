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

- **FR-001** : aucun test retiré ni seuil abaissé (JUnit, Vitest, garde-fous, Playwright, Lighthouse).
  Exception décidée par l'utilisateur le 2026-12-25 : le job `infra` est retiré de la CI ; ses contrôles
  (`infra/tests/`) restent dans le dépôt et se lancent à la main.
- **FR-002** : l'API et le front sont construits une fois ; les E2E réutilisent l'API, Lighthouse l'API et le front.
- **FR-003** : les lots de tests de l'API contiennent chaque classe exactement une fois (vérifié en CI).
- **FR-004** : Lighthouse porte sur le code construit ; les E2E gardent les serveurs de développement.
- **FR-005** : un changement de contrat (`specs/**/contracts/*.yaml`) relance la CI.
- **FR-006** : chaque test E2E est dans un lot et un seul ; un test absent de son lot fait échouer la CI.

## Critères de succès

- **SC-001** : CI complète verte en 5 minutes au plus (à mesurer).
- **SC-002** : chaque job E2E dure 2 minutes au plus, préparation comprise (à mesurer).

## Hors périmètre

- Déblocage de la facturation GitHub (action du propriétaire du compte).
