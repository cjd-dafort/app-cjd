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
3. **Given** un changement limité à la documentation, **When** je pousse, **Then** aucun test ne s'exécute (sauf
   `docs/relecture/` dans une pull request : un test de CI vérifie ces listes) ; sur une
   pull request, `ci-ok` répond quand même (sinon la fusion resterait bloquée).
4. **Given** une étiquette de version, **When** la release appelle la CI, **Then** tout s'exécute, sans filtre.

## User Story 2 — Suite E2E complète en CI, bloquante (P1)

Décision de l'utilisateur du 2026-12-27.

1. **Given** une vérification en local, **When** l'assistant lance la suite E2E sans cibler de parcours, **Then** la
   commande est refusée et le message indique comment cibler.
2. **Given** une pull request dont un job de CI échoue ou est annulé, **When** je veux la fusionner, **Then** GitHub
   refuse.
3. **Given** une pull request dont toute la CI est verte, **When** je veux la fusionner, **Then** c'est possible.

## Exigences

- **FR-001** : aucun test retiré ni seuil abaissé (JUnit, Vitest, garde-fous, Playwright, Lighthouse).
  Exception décidée par l'utilisateur le 2026-12-25 : le job `infra` est retiré de la CI ; ses contrôles
  (`infra/tests/`) restent dans le dépôt et se lancent à la main.
- **FR-002** : l'API et le front sont construits une fois ; les E2E réutilisent l'API, Lighthouse l'API et le front.
- **FR-003** : les lots de tests de l'API contiennent chaque classe exactement une fois (vérifié en CI).
- **FR-004** : Lighthouse porte sur le code construit ; les E2E gardent les serveurs de développement.
- **FR-005** : un changement de contrat (`specs/**/contracts/*.yaml`) relance la CI.
- **FR-006** : chaque test E2E est dans un lot et un seul ; un test absent de son lot fait échouer la CI.
- **FR-007** : en local, seuls les parcours E2E affectés par le changement sont lancés, en mobile et desktop ; la suite
  complète tourne en CI. Un hook impose le ciblage à l'assistant ; les deux formats relèvent de la
  consigne (un seul format reste possible pour diagnostiquer un échec).
- **FR-008** : le contrôle `ci-ok` regroupe tous les jobs ; il est obligatoire pour fusionner dans `main`, sans
  contournement, et échoue si un job échoue, est annulé ou est sauté à tort.

## Critères de succès

- **SC-001** : CI complète verte en 5 minutes au plus (à mesurer).
- **SC-002** : chaque job E2E dure 2 minutes au plus, préparation comprise (à mesurer).

## Hors périmètre

- Limites acceptées de `ci-ok` :
  - il protège des erreurs, pas d'un contributeur malveillant : une PR peut modifier `ci.yml`, et aucune approbation
    n'est exigée ;
  - une PR n'a pas à être à jour avec `main` : deux PR vertes séparément peuvent se gêner une fois fusionnées (même
    numéro de migration) ;
  - `restore-test.yml` (changements d'`infra/`) n'en fait pas partie.
- Déblocage de la facturation GitHub (action du propriétaire du compte).
