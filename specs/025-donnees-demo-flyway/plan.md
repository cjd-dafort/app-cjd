# Implementation Plan: Données de démonstration chargées par migration de base

**Branch**: `025-donnees-demo-flyway` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/025-donnees-demo-flyway/spec.md`

## Summary

Les données de démonstration (contenu de la SPEC 020) ne sont plus chargées par `scripts/seed-demo.mjs` à travers
l'API, mais par une **seconde instance Flyway**, active seulement si `cjd.demo.mode=true` (`CJD_DEMO_MODE`), qui
applique après la structure des **lots versionnés** (`db/demo/`, historique `flyway_demo_history`). Chaque lot
s'applique une fois, n'insère qu'avec `ON CONFLICT DO NOTHING` et des UUID figés. Les photos passent par des
migrations Java qui appellent le traitement du module médias (variantes de la SPEC 003). Tout le chargement (lots SQL, photos, contrôle) tient dans une seule transaction Spring, Flyway passant par un
`SpringCommitDataSource`, dérivé de `TransactionAwareDataSourceProxy` (research R-04). Une garde refuse le démarrage
si le mode est demandé sous le profil `prod`. Le script et sa documentation sont retirés.

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 (API) ; SQL PostgreSQL 18.
**Primary Dependencies**: Flyway (déjà présent via Spring Boot) ; module `media` (traitement d'image existant).
Aucune dépendance nouvelle.
**Storage**: PostgreSQL (tables existantes + `flyway_demo_history`) ; fichiers médias sous `cjd.media.root`.
**Testing**: JUnit 5 + Testcontainers PostgreSQL (`./mvnw verify`) ; `node --test` pour les garde-fous inchangés.
**Target Platform**: conteneur API (Docker) en local et en recette ; production inchangée.
**Project Type**: web-service (module `api/` du monorepo) ; aucun écran.
**Performance Goals**: chargement complet sur base vide < 30 s (19 images à traiter) ; redémarrage à jour : coût nul
hors lecture de l'historique.
**Constraints**: aucune trace en production (FR-006) ; transaction unique par démarrage (`group=true`, règle
`base-de-donnees.md`) ; compatibilité N-1 des migrations de structure inchangée.
**Scale/Scope**: ~10 lots SQL, ~4 migrations Java (photos), ~1,8 Mo d'images.

## Constitution Check

| Principe | Vérification | État |
|---|---|---|
| I. Bilingue | contenu FR + AR publié, alt FR/AR des photos (FR-003, FR-008) | OK |
| II. Mobile/desktop | aucun écran nouveau ; la démo alimente les écrans existants | N/A |
| III. Sobre en données | aucune donnée personnelle réelle ; images reprises de la maquette | OK |
| V. Rien d'inventé | contenu recopié de `scripts/demo/data.mjs` ; manques → `[À CONFIRMER]` (FR-004) | OK |
| VII. Sécurité par défaut | mode inactif par défaut, refusé sous `prod`, aucun compte admin créé | OK |
| VIII. Simple à exploiter | une étape au lieu de quatre (SC-002) | OK |
| IX. Testé | un test par scénario d'acceptation (voir Tests) | OK |
| X. Fidèle aux maquettes | contenu de la maquette, inchangé | OK |

Écart documenté (pas une violation de la constitution) : spec technique §14 prévoyait `R__demo.sql` ; remplacé par des
lots versionnés à historique distinct (research R-01, R-02). §14 sera mise à jour (FR-012).

Re-vérification après la phase 1 : inchangée, aucune violation.

## Project Structure

### Documentation (this feature)

```text
specs/025-donnees-demo-flyway/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/demo-mode.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
api/src/main/java/mr/cjd/site/
├── demo/                              # nouveau module Spring Modulith
│   ├── package-info.java
│   ├── DemoConfig.java                # @ConditionalOnProperty cjd.demo.mode : bean demoFlyway + initialiseur
│   ├── DemoModeGuard.java             # EnvironmentPostProcessor : refus sous prod (FR-005)
│   ├── DemoDataCheck.java             # après migrate(), même transaction : règles métier (FR-009)
│   ├── (DemoIds non créé : voir research R-11)
│   └── migration/V0xx_n__*_photos.java  # migrations Java des photos
└── media/
    ├── api/MediaApi.java              # + importDemo(...)
    └── domain/MediaService.java       # traitement factorisé, sans limite d'envoi ni contrôle de rôle

api/src/main/resources/
├── META-INF/spring.factories          # enregistrement de DemoModeGuard
└── db/demo/
    ├── V002_1__settings.sql … V015_1__reports.sql
    └── images/                        # copie de docs/design/images

api/src/test/java/mr/cjd/site/demo/
├── DemoModeGuardTests.java            # US2-1, US2-2
├── DemoDataTests.java                 # US1-1, US1-2, US1-3, US3-1, US3-2, SC-005, edge cases
└── DemoHistoryTests.java              # US2-3 : historique de structure identique avec / sans démo

scripts/seed-demo.mjs, scripts/demo/  # supprimés (FR-012)
.claude/skills/demo-local/            # start-demo.sh : CJD_DEMO_MODE=true, plus de seed
CLAUDE.md, docs/exploitation.md, docs/runbooks/recette.md, docs/reference/specification-technique-cjd.md §14
infra/compose.staging.yml             # commentaire « à aligner » retiré
```

**Structure Decision**: tout est côté `api/` ; nouveau module `demo` qui dépend de l'API publique de `media` (règle
Spring Modulith : pas d'accès au paquet `media.domain`).

## Tests (un par scénario)

| Scénario | Test |
|---|---|
| US1-1 contenu présent FR/AR, publié | `DemoDataTests.loadsMockupContentOnEmptyDatabase` |
| US1-2 pas de doublon | `DemoDataTests.secondStartupAddsNothing` |
| US1-3 modifications conservées | `DemoDataTests.manualEditSurvivesRestart` |
| US1-4 remise à zéro | `DemoDataTests.reloadsAfterDatabaseReset` (base recréée) |
| US2-1 production sans démo | `DemoHistoryTests.noDemoTableWithoutDemoMode` |
| US2-2 refus sous prod | `DemoModeGuardTests.refusesDemoModeUnderProd` |
| US2-3 historique de production propre | `DemoHistoryTests.schemaHistoryIdenticalWithDemo` |
| US3-1 variantes et alt | `DemoDataTests.everyDemoPhotoHasAllVariants` |
| US3-2 photo supprimée non recréée | `DemoDataTests.deletedPhotoNotRecreated` |
| Edge : lot en échec → rollback, donnée nommée | `DemoDataTests.failingBatchRollsBackAndNamesData` |
| Edge : lot modifié → arrêt | `DemoDataTests.modifiedBatchStopsStartup` |
| Edge : `migrate` n'applique pas la démo | `DemoDataTests.migrateCommandSkipsDemo` |

## Complexity Tracking

Aucune violation de la constitution.
