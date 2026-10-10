# Implementation Plan: Qualité multi-formats

**Branch**: `017-parite-mobile-desktop` (spec `019-qualite-multi-formats` ; branche dédiée à trancher avant l'implémentation) | **Date**: 2026-10-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/019-qualite-multi-formats/spec.md` ; entrées : §13 de la spec technique, `docs/specs-input/019-qualite-multi-formats/plan-input.md`.

## Summary

Poser le filet de sécurité de la parité mobile/desktop (spec fonctionnelle v1.2) **sans toucher au code applicatif** :
(1) la configuration Playwright passe le projet desktop à **1440×900** et ajoute un projet de **balayage de largeurs** ;
(2) un test de **défilement horizontal** parcourt chaque écran livré du backoffice et `/fr`, `/ar` du site à six largeurs ;
(3) un **parcours e2e du site public** (`/fr`, `/ar`, mobile et desktop) est ajouté ;
(4) les cas de navigation de la spec 016 restés sans exécution (T032) sont complétés puis réellement exécutés ;
(5) **Lighthouse CI** (`@lhci/cli`, déjà prévu par la spec technique §13) mesure la page d'accueil en deux profils avec des seuils versionnés ;
(6) le job CI et `web/README.md` sont mis à jour. Décisions et alternatives : [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 6 (Node.js ≥ 24.15) ; aucune modification Java.

**Primary Dependencies**: `@playwright/test` ^1.64 et `axe-core` déjà présents. **Ajout** : `@lhci/cli` en `devDependency` (prévu par la spec technique §13, hors bundle : justification dans [research.md](research.md) R-03).

**Storage**: N/A (compte de test et base de développement existants, via `web/e2e/support.ts`).

**Testing**: Playwright (parcours, balayage, site public), axe-core dans le navigateur (déjà dans `support.ts`), Lighthouse CI (mesure). Aucun nouveau test Vitest.

**Target Platform**: Chromium (mobile tactile et desktop) en local et en CI Linux ; pile : PostgreSQL + Mailpit + API + `start:admin` + `start:site`.

**Project Type**: web — monorepo ; cette spec ne touche que `web/` (tests, config), `.github/workflows/ci.yml` et la documentation.

**Performance Goals**: affichage principal < 2,5 s ; poids < 1 Mo ; accessibilité ≥ 95 (NFR-01 à NFR-03), médiane de 3 exécutions par profil.

**Constraints**: parcours séquentiels (une base partagée, `workers: 1`) ; durée e2e doublée acceptée (< 15 min en CI, SC-004) ; identifiants en anglais ; aucun secret dans le dépôt (comptes de test créés par `support.ts`).

**Scale/Scope**: 2 formats, 6 largeurs, 2 profils Lighthouse, ~7 fichiers e2e existants + 2 nouveaux (`site.spec.ts`, `widths.spec.ts`), 2 fichiers de config Lighthouse.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Le site est contrôlé en `/fr` et `/ar` (direction de lecture, contenu). |
| II. Mobile et desktop à égalité | ✅ | Cette spec **est** la mise en application : deux formats, 1440 px, balayage 360-1920 px. Pas de nouvel écran, donc pas de maquette à ajouter. |
| III. Sobre en données | ✅ | Seuils de poids < 1 Mo et LCP vérifiés automatiquement. |
| IV. Accessible (WCAG 2.2 AA) | ✅ | axe sur chaque parcours, Lighthouse ≥ 95. |
| V. Rien d'inventé | ✅ | Les contrôles n'inventent aucune donnée ; seuils issus des NFR. |
| VI. Le bureau garde la main | ✅ | Sans objet. |
| VII. Sécurité par défaut | ✅ | Aucun nouveau point d'entrée applicatif ; comptes de test générés, jamais versionnés. |
| VIII. Simple à exploiter | ✅ | Une commande `npm run e2e`, une `npm run lighthouse` ; aucun service de production ajouté. |
| IX. Testé avant d'être livré | ✅ | Exécution dans les deux formats exigée par la v1.2. |
| X. Fidèle aux maquettes | ✅ | Vérification de la conformité de largeur ; la fidélité visuelle reste à la revue (`revue-a11y-rtl`). |
| Règle : identifiants en anglais (ADR-0008) | ✅ | `widths.spec.ts`, `site.spec.ts`, `lighthouserc.*.json`. |
| Règle : CSS physique interdite | ✅ | Aucun CSS écrit. |
| Règle : dépendance front justifiée | ✅ | `@lhci/cli` : listé dans la spec technique §13, devDependency, justifié en R-03. |
| Règle : chaque écran livré a ses deux maquettes et un E2E dans les deux formats | ✅ | Objet même de cette spec. |

Re-évaluation après conception : aucun écart nouveau.

## Project Structure

### Documentation (this feature)

```text
specs/019-qualite-multi-formats/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── quality-gates.md     # seuils, formats, largeurs, rapports
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks
```

### Source Code (repository root)

```text
web/
├── playwright.config.ts        # desktop 1440×900 ; projets site-* et widths
├── e2e/
│   ├── support.ts              # + constantes WIDTHS, helper expectNoHorizontalScroll, URL du site
│   ├── navigation.spec.ts      # + cas manquants de la 016, exécution réelle
│   ├── site.spec.ts            # NOUVEAU : /fr et /ar, mobile + desktop, axe
│   └── widths.spec.ts          # NOUVEAU : balayage 6 largeurs, backoffice + site
├── lighthouserc.mobile.json    # NOUVEAU : profil « mobile 4G lente »
├── lighthouserc.desktop.json   # NOUVEAU : profil « desktop »
├── package.json                # + scripts lighthouse, devDependency @lhci/cli
└── README.md                   # commande unique, formats, largeurs, ports occupés
.github/workflows/ci.yml        # + job e2e et job lighthouse (artefacts de rapports)
```

**Structure Decision**: tout reste dans `web/e2e/` et `web/` ; la liste des écrans balayés est dérivée de `admin/src/app/layout/navigation.ts` (source unique de la navigation) pour que chaque écran livré rejoigne automatiquement le balayage.

## Complexity Tracking

Aucune violation à justifier.
