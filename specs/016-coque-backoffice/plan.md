# Implementation Plan: Coque du backoffice

**Branch**: `016-coque-backoffice` | **Date**: 2026-10-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/016-coque-backoffice/spec.md`

## Summary

Le backoffice reçoit sa **coque** : un composant de route parent `bo-shell` qui entoure toutes les pages protégées. Au-delà de
1024 px il affiche un **menu latéral** (`bo-sidebar`, maquette *BoSidebar*) ; en dessous, une **barre d'onglets** fixe
(`bo-tab-bar`, maquette *BoTabbar*) et un écran **« Plus »** (maquette *BO · Mobile · Plus*). La bascule est faite en CSS
(`lg:`), jamais en JavaScript, donc sans rechargement. Toute la navigation vient d'**un seul fichier** (`layout/navigation.ts`)
lu par un `NavigationService` qui filtre par **rôle** (`SessionService`) et par **écrans livrés** : une entrée dont l'écran
n'existe pas n'apparaît pas. Trois composants réutilisables rejoignent `projects/ui` : `ui-icon`, `ui-badge`, `ui-avatar`.
Aucun changement d'API, de base ni de dépendance. Décisions et alternatives : [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 6 (Node.js ≥ 24.15) ; aucune modification côté Java.

**Primary Dependencies**: Angular 22 (standalone, signals, zoneless), Angular Router, Tailwind CSS 4 (jetons de `ui`),
  Angular CDK déjà présent. **Aucune dépendance ajoutée.**

**Storage**: aucun (état de session et compteur déjà fournis par `SessionService` et `SettingsService`).

**Testing**: Vitest (filtrage par rôle, entrées visibles, `aria-current`, déconnexion, lien d'évitement, redirection de
  « Plus » sur grand écran) ; axe-core à 390 px et 1440 px sur la coque et sur chaque composant `ui` créé ; Playwright
  (parcours : connexion, navigation mobile puis PC).

**Target Platform**: navigateurs mobiles et de bureau récents ; SPA servie sous `/admin/`.

**Project Type**: web — monorepo `api/` + `web/` ; cette spec ne touche que `web/`.

**Performance Goals**: coque rendue sans requête supplémentaire hors le compteur « à compléter » (déjà utilisé par le
  tableau de bord) ; aucun JavaScript pour la bascule PC / mobile ; icônes en SVG en ligne (pas de police d'icônes).

**Constraints**: WCAG 2.2 AA ; zones tactiles ≥ 44 px ; propriétés CSS logiques ; couleurs par jetons uniquement ; zone sûre
  en bas (`env(safe-area-inset-bottom)`) ; `prefers-reduced-motion` respecté.

**Scale/Scope**: 1 coque, 5 composants (3 dans `ui`, 2 + 1 page dans `admin`), 1 service, 1 fichier de définition.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Hors périmètre : le backoffice est en français seul (spec technique §9.2). Aucune chaîne n'entre dans `site`. |
| II. Mobile et desktop à égalité | ⚠️ | Conçu à 390 px (barre d'onglets, « Plus ») puis élargi (menu latéral) ; zones ≥ 44 px. Écart v1.2 : parité desktop (1440 px, défilement 360-1920 px) à traiter par les specs 017 et 019. |
| III. Sobre en données | ✅ | Aucune dépendance, icônes SVG en ligne, aucune requête ajoutée. |
| IV. Accessible (WCAG 2.2 AA) | ✅ | Régions `nav` nommées, `aria-current`, lien d'évitement, focus visible, contrastes du menu sombre vérifiés, test axe. |
| V. Rien d'inventé | ✅ | Pas de lien vers un écran inexistant ; pas de donnée de démonstration de la maquette. |
| VI. Le bureau garde la main | ✅ | Sans objet (aucune publication). |
| VII. Sécurité par défaut | ✅ | Masquer une entrée n'est qu'ergonomique : les gardes de route et l'API restent l'autorité. Aucun nouveau point d'entrée. |
| VIII. Simple à exploiter | ✅ | Aucun service ni variable nouvelle. |
| IX. Testé avant d'être livré | ✅ | Chaque scénario d'acceptation → un test (table dans `quickstart.md`). |
| X. Fidèle aux maquettes | ✅ | Planches *BoSidebar*, *BoTabbar*, *BO · Mobile · Plus*, *BO · PC · Tableau de bord* lues sur l'artifact distant ; écarts assumés listés dans `research.md` (R-06). |
| Règle : identifiants en anglais (ADR-0008) | ✅ | `bo-shell`, `bo-sidebar`, `bo-tab-bar`, `more`, `navigation.ts`, clés et routes en anglais. |
| Règle : composant `ui` testé axe | ✅ | `ui-icon`, `ui-badge`, `ui-avatar` : test unitaire + test axe chacun. |
| Règle : maquette distante | ✅ | Source : https://claude.ai/artifact/YFL9PSt9dtQCKgJ1QmHkz4. |
| Règle : CSS physique interdite | ✅ | `ms-*`, `pe-*`, `start-*`, `text-start` ; le chevron de « Plus » est retourné en RTL par `rtl:` si besoin. |
| Règle : dépendance front sans justification | ✅ | Aucune. |

**Post-conception** : mêmes verdicts.

## Project Structure

### Documentation (this feature)

```text
specs/016-coque-backoffice/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
web/projects/ui/src/
├── lib/icon/               # ui-icon : tracés SVG nommés (home, book, news, mail, more, cash, member-check, chart,
│                           #   settings, user, users, building, eye, logout, plus, chevron, search)
├── lib/badge/              # ui-badge : variantes count (sur nuit / sur blanc) et status (alerte, ok, neutre)
├── lib/avatar/             # ui-avatar : initiales, tailles 32 / 36 / 44
├── styles/tokens.css       # + jetons du menu sombre (navy-text, navy-muted, line-soft, blue-soft)
└── public-api.ts           # exports

web/projects/admin/src/app/
├── layout/
│   ├── navigation.ts           # NAV_GROUPS : seule définition de la navigation
│   ├── navigation.service.ts   # filtre par rôle et par écrans livrés ; onglets ; pastilles
│   ├── bo-shell.ts             # parent de route : lien d'évitement + sidebar + tab bar + <main>
│   ├── bo-sidebar.ts
│   ├── bo-tab-bar.ts
│   └── bo-page-header.ts       # titre + <ng-content> pour les actions
├── pages/more/                 # écran « Plus »
├── app.ts                      # ne garde que <router-outlet> (la barre provisoire disparaît)
├── app.routes.ts               # routes protégées sous bo-shell
└── pages/home/home.ts          # perd la liste de liens provisoire (garde le message d'accès refusé)

docs/design/jetons.md           # jetons ajoutés
```

**Structure Decision**: composants réutilisables dans `ui` (préfixe `ui-`) ; composants propres au backoffice dans
`admin/src/app/layout/` (préfixe `bo-`) ; une seule source de navigation.

## Périmètre : ce que cette spec livre et ce qui revient aux autres

| Livré ici | Revient aux specs suivantes |
|---|---|
| Coque, menu latéral, barre d'onglets, « Plus », en-tête de page, composants `ui-icon` / `ui-badge` / `ui-avatar` | Chaque spec d'écran (005 à 011, 013 à 015) ajoute **sa ligne** dans `navigation.ts` et son en-tête via `bo-page-header` |
| Entrées pour les écrans déjà livrés : Tableau de bord, Page d'accueil, Paramètres du site, Utilisateurs | Recherche de l'en-tête PC, tableau de bord réel (SPEC 011) |
| Jeu d'onglets « trésorier » (défini, inactif) | Rôle Trésorier et ses écrans (SPEC 013 à 015) |

## Dépendances à valider

Aucune nouvelle. `projects/ui` n'importe rien d'Angular hors `@angular/core` et `@angular/common` pour ces trois composants.

## Complexity Tracking

Aucune violation de la constitution à justifier.
