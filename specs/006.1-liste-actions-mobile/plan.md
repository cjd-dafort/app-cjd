# Implementation Plan: Liste des actions sur mobile (SPEC 006.1)

**Branch**: `006.1-liste-actions-mobile` | **Date**: 2026-12-21 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006.1-liste-actions-mobile/spec.md`

## Summary

La liste des actions existe depuis la SPEC 006 (`web/projects/admin/src/app/pages/actions/actions-page.*`) : années
avec compteur, recherche, filtre de statut, lignes réordonnables, éditeur à côté sur ordinateur et à la place au
téléphone. Elle a été construite sans planche mobile. Cette spec **aligne la version mobile sur `BO-Mobile-Actions`**
(lue dans l'artifact le 2026-12-21, identique à la copie de secours du 2026-12-17) **sans toucher à l'API ni aux
données** : en-tête blanc collé en haut (titre, bouton « Nouvelle », sélecteur d'année), lignes regroupées dans une
seule carte (photo carrée 64 px, titre, statut, « AR incomplet », chevron), aide sous la carte. Deux petites extensions
de composants `ui`, compatibles avec l'existant : `ui-segmented-tabs` reçoit un nombre maximal de colonnes (segments
qui passent à la ligne) et `ui-sortable-list` une classe de conteneur. La colonne desktop (`BO-PC-Actions`) ne change
pas, hors libellé du bouton déjà conforme. Tests : Vitest de la page et des deux composants, Playwright mobile et
desktop de la liste, ajout de `/actions` au balayage des largeurs et à Lighthouse. Décisions : [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 6, Angular 22 (front seul) ; API Java 25 inchangée

**Primary Dependencies**: Angular 22 (signaux, Router, CDK Drag & Drop déjà présent), Tailwind CSS 4, composants `ui`
existants (`ui-segmented-tabs`, `ui-sortable-list`, `ui-badge`, `ui-icon`). **Aucune dépendance ajoutée.**

**Storage**: aucun changement (tables `action`, `action_result` de la SPEC 006)

**Testing**: Vitest (+ axe via `ui/src/lib/testing/axe.ts`) ; Playwright projets `mobile` et `desktop` ; `widths` ;
`admin-lighthouse`

**Target Platform**: backoffice PWA (navigateurs mobiles et desktop)

**Project Type**: web — monorepo, seul `web/` est touché

**Performance Goals**: aucune requête ajoutée (une seule `GET /api/admin/actions` déjà en place) ; vignettes en
`loading="lazy"` au-delà des premières lignes ; budget du backoffice inchangé

**Constraints**: aucun défilement horizontal de 360 à 1920 px ; zones tactiles ≥ 44 px ; propriétés CSS logiques ;
jetons de couleur seulement (hook hex-color) ; bascule à 1024 px

**Scale/Scope**: 1 écran (liste), 2 composants `ui` étendus, ~20 actions par année

## Constitution Check

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Interface du backoffice en français ; « AR incomplet » garde la règle de complétude de la 006 ; aucune valeur AR masquée ni remplacée. |
| II. Mobile et desktop à égalité | ✅ | `BO-Mobile-Actions` et `BO-PC-Actions` relues ; mêmes informations dans les deux formats ; E2E mobile ET desktop ; `/actions` ajouté au balayage 360-1920 px et à Lighthouse. |
| III. Sobre en données | ✅ | Aucune requête ni dépendance ajoutée ; vignettes différées. |
| IV. Accessible | ✅ | Onglets ARIA existants (année annoncée « sélectionnée ») ; nom de lien = titre + statut + alerte ; chevron décoratif ; zones ≥ 44 px ; boutons Monter / Descendre conservés (WCAG 2.5.7). |
| V. Rien d'inventé | ✅ | Aucun contenu de planche recopié ; listes vides avec message neutre. |
| VI. Le bureau garde la main | ✅ | Aucun changement de cycle de publication. |
| VII. Sécurité par défaut | ✅ | Aucune route ni donnée nouvelle ; garde de rôle existante (EDITOR, ADMIN) inchangée et retestée. |
| VIII. Simple à exploiter | ✅ | Front seul ; rien à déployer de plus. |
| IX. Testé avant d'être livré | ✅ | Table scénario → test dans [quickstart.md](quickstart.md). |
| X. Fidèle aux maquettes | ✅ | Écarts listés et justifiés (research R-04) ; soumis à `verification-maquette`. |
| Composants répétés | ✅ | Extensions de `ui-segmented-tabs` et `ui-sortable-list` plutôt que nouveau composant ; pas de classes dupliquées. |
| Identifiants anglais | ✅ | Nouvelles entrées : `maxColumns`, `listClass` ; aucun terme métier nouveau au glossaire. |
| Migrations | ✅ | Aucune. |

**Post-conception** : mêmes verdicts.

## Project Structure

### Documentation (this feature)

```text
specs/006.1-liste-actions-mobile/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/actions-list-screen.md     (contrat d'écran ; l'API reste celle de specs/006-actions/contracts)
├── checklists/requirements.md
└── tasks.md                             (/speckit-tasks)
```

### Source Code (repository root)

```text
web/projects/ui/src/lib/segmented-tabs/segmented-tabs.ts (+ .spec.ts)   input maxColumns (défaut : tous sur une ligne)
web/projects/ui/src/lib/sortable-list/sortable-list.ts (+ .spec.ts)     input listClass (conteneur <ul>)
web/projects/admin/src/app/pages/actions/actions-page.html               en-tête mobile collé, carte unique, vignette
                                                                          64 px, chevron, aide, bouton « Nouvelle »
web/projects/admin/src/app/pages/actions/actions-page.ts                 commentaire de planche ; rien d'autre attendu
web/projects/admin/src/app/pages/actions/actions-page.spec.ts            scénarios US1 / US2 (Vitest)
web/e2e/actions-list.spec.ts                                             nouveau : US1 et US2, mobile ET desktop
web/e2e/widths.spec.ts ; web/e2e/admin-lighthouse.spec.ts                + /actions
```

**Structure Decision** : extension du code de la SPEC 006, aucun fichier dupliqué ; aucun changement dans `api/`.

## Périmètre

| Élément | Ici | Ailleurs |
|---|---|---|
| Présentation mobile de la liste, sélecteur d'années à la ligne | Oui | — |
| Données, routes `GET /api/admin/actions`, droits | Réutilisés tels quels | SPEC 006 |
| Éditeur `BO-Mobile-Action` | Non (ouvert depuis la liste seulement) | SPEC 006, 003.1 |
| Historique, suppression | Non | SPEC 006.2 |

## Dépendances à valider

Aucune.

## Complexity Tracking

Aucune violation à justifier.
