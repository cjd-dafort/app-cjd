# Implementation Plan: Consignes Claude unifiées

**Branch**: `023-consignes-unifiees` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/023-consignes-unifiees/spec.md`

## Summary

Remplacer les quatre `CLAUDE.md` par un seul à la racine (≤ 100 lignes, index), ranger les règles détaillées dans
`.claude/rules/*.md` (fichiers thématiques à portée par chemins via l'en-tête `paths:` de Claude Code), et étendre le
garde-fou `PreToolUse` existant (`.claude/hooks/garde-fichiers.mjs`) avec un moteur de règles en Node sans dépendance :
RTL, couleur en dur, cohérence des clés FR/AR, écriture d'`infra/.env`, plus deux avertissements (SSR, clé FR seule).
Tests par `node --test`, lancés en CI.

## Technical Context

**Language/Version**: Node.js ≥ 24 (ESM, `.mjs`), Markdown

**Primary Dependencies**: aucune (modules Node intégrés : `node:fs`, `node:path`, `node:child_process`, `node:test`)

**Storage**: fichiers du dépôt (`CLAUDE.md`, `.claude/rules/`, `.claude/hooks/`)

**Testing**: `node --test .claude/hooks/tests/` (cas refusés, acceptés, exemptions, panne) ; job CI dédié

**Target Platform**: poste du développeur (Linux) et CI GitHub Actions

**Project Type**: outillage du dépôt (hooks Claude Code + documentation)

**Performance Goals**: < 0,5 s par écriture contrôlée (SC-006) ; un seul processus Node, aucun appel réseau

**Constraints**: aucun code applicatif modifié (FR-017) ; ne contrôler que le texte nouvellement écrit (FR-018) ;
panne = laisser passer (FR-015)

**Scale/Scope**: 4 fichiers de consignes (178 lignes) → 1 + 8 fichiers de règles ; 6 règles bloquantes, 2 avertissements

## Constitution Check

| Principe | Évaluation |
|---|---|
| I. Bilingue | Renforcé : contrôle des clés FR/AR (hook) |
| II. Mobile et desktop | Sans objet (aucun écran) ; règle déplacée dans `qualite-revues.md` sans changement |
| III–VIII | Sans objet ou inchangés ; VII renforcé (`infra/.env` bloqué en écriture) |
| IX. Testé | Chaque règle dure a ses tests `node --test` exécutés en CI |
| X. Maquettes | Règles d'intégration déplacées dans `maquette-design.md` sans changement de fond |
| Gouvernance | La ligne « Guide d'exécution » (constitution l. 98) doit changer : **soumis à confirmation** du développeur (tâche isolée, non faite sans accord) |

Gate : PASS (aucune violation ; une modification de la constitution en attente de confirmation).
Re-vérification post-conception : PASS.

## Project Structure

### Documentation (this feature)

```text
specs/023-consignes-unifiees/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/hook-protocol.md      # entrée/sortie du garde-fou, format des messages
├── contracts/rules-layout.md       # fichiers de règles, portée, en-tête
├── traceability.md                 # livré à l'implémentation (FR-004)
└── tasks.md
```

### Source Code (repository root)

```text
CLAUDE.md                           # unique (≤ 100 lignes)
.claude/
├── rules/
│   ├── conventions.md              # toujours chargé
│   ├── qualite-revues.md           # toujours chargé
│   ├── bilingue-rtl.md             # web/**, api/**/*Bilingual*
│   ├── maquette-design.md          # web/**, docs/design/**
│   ├── api.md                      # api/**
│   ├── base-de-donnees.md          # api/src/main/resources/db/**, api/**/domain/**, api/**/infra/**
│   ├── front.md                    # web/**
│   └── infra-securite.md           # infra/**, .github/**, scripts/**
├── hooks/
│   ├── garde-fichiers.mjs          # point d'entrée existant (étendu)
│   ├── regles/                     # une règle par module : rtl, couleur, i18n, secrets, migration, ssr
│   └── tests/                      # node --test
└── settings.json                   # inchangé (même hook PreToolUse)
api/CLAUDE.md, web/CLAUDE.md, infra/CLAUDE.md   # supprimés
```

**Structure Decision**: un seul point d'entrée de hook (FR-013), règles en modules testables isolément.

## Complexity Tracking

Aucune violation à justifier.
