# Implementation Plan: Données réelles du club en recette

**Branch**: `038-donnees-reelles-recette` | **Date**: 2027-01-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/038-donnees-reelles-recette/spec.md`

## Summary

Une commande d'exploitation `import-club-data` lit les quatre classeurs et un fichier de décisions, contrôle tout, puis
charge membres, adhésions, cotisations et caisse en une seule transaction. Les versements sans date portent une date
provisoire « à confirmer », que le trésorier remplace une fois. Un justificatif peut être joint ensuite à toute opération
reprise. La recette garde la démonstration du site mais plus celle des membres ni de la caisse.

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 ; TypeScript, Angular 22 (`admin`) ; Bash.
**Primary Dependencies**: `fastexcel-reader` (nouvelle, API seulement, Apache 2.0, même projet que `fastexcel`). Aucune côté front.
**Storage**: PostgreSQL 18, migration `V040`.
**Testing**: JUnit et Testcontainers, Vitest, Playwright mobile et desktop, bats. Classeurs fictifs générés par les tests.
**Target Platform**: recette (Docker Compose) ; inactif en production.
**Project Type**: monorepo `api/`, `web/`, `infra/`.
**Performance Goals**: chargement d'une centaine de lignes en moins de 30 s ; recharge complète en moins de 15 min (SC-006).
**Constraints**: dépôt public, aucune donnée réelle ; transaction unique ; compatibilité N-1.
**Scale/Scope**: quelques dizaines de membres, moins de 200 opérations ; cinq écrans existants touchés (registre, fiche, caisse,
détail d'opération, rapports), plus le refus de clôture.

## Constitution Check

| Principe | Vérification | État |
|---|---|---|
| II. Mobile et desktop | écrans existants modifiés dans les deux formats, E2E dans les deux | OK |
| V. Rien d'inventé | date et téléphone absents marqués, jamais devinés ; anomalies signalées | OK |
| VI. Le bureau garde la main | chargement et confirmation de date tracés | OK |
| VII. Sécurité par défaut | classeurs hors dépôt et supprimés du serveur, sorties sans donnée personnelle, accès par rôle | Écart : recette en HTTP, voir ci-dessous |
| VIII. Simple à exploiter | une commande, un script | OK |
| IX. Testé | un test par scénario | OK |
| X. Fidèle aux maquettes | « Date à confirmer », sa saisie et l'ajout d'un justificatif ne sont sur aucune planche | Écart, voir ci-dessous |

Re-vérification après conception : inchangée.

## Project Structure

### Documentation (this feature)

```text
specs/038-donnees-reelles-recette/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
└── contracts/import-command.md, contracts/imported-operations.yaml
```

### Source Code (repository root)

```text
api/src/main/java/mr/cjd/site/
├── clubimport/                # nouveau module : lecture, contrôle, commande
├── members/api/MemberIntake.java      # écriture des membres et paiements repris
├── cashbook/api/CashIntake.java       # compte, recettes et dépenses reprises
├── cashbook/domain/ImportedOperations.java   # date confirmée, justificatif joint après coup
└── reports/                   # mention des dates à confirmer
api/src/main/resources/db/migration/V040__club_data_import.sql
api/src/main/resources/db/demo/{site,club,images}/
web/projects/admin/src/app/pages/{cash,members,reports}/
infra/import-staging.sh, infra/compose.staging.yml, infra/deploy-staging.sh, infra/staging-entry.sh
```

**Structure Decision**: le module `clubimport` dépend des seules API publiques de `members`, `cashbook` et `auth`. Les
règles métier restent dans leur module.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Interface sans planche (X) | date et justificatif saisis après coup, décision de l'utilisateur du 2027-01-02 | la deviner violerait le principe V ; composants existants, rendu soumis à l'utilisateur |
| Exception à l'immuabilité (SPEC 013, ADR-0007) | remplacer une fois une date provisoire | annuler et ressaisir doublerait les écritures |
| Données réelles sur une recette en HTTP, cookies sans `Secure` (VII) | décision de l'utilisateur du 2027-01-02 | HTTPS proposé et écarté ; mot de passe de recette et rôles conservés |
| Données réelles en recette (SPEC 024) | demande de l'utilisateur | l'anonymisation empêche le bureau de reconnaître ses cas |
