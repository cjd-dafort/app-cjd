# Implementation Plan: Actions

**Branch**: `006-actions` | **Date**: 2026-10-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-actions/spec.md`

## Summary

Les éditeurs et administrateurs gèrent les actions du club (photo 3:2, date, année scolaire, lieu / titre / description /
mention courte FR-AR, 0 à 4 résultats admis / total, mise en avant) selon le cycle **Enregistrer / Aperçu / Publier**
des SPEC 004-005, **par action**. Côté API, module `content` : entité `Action` (colonnes publiées + `draft jsonb`, comme
`Hero`), résultats publiés dans `action_result` avec `CHECK (admitted BETWEEN 0 AND total)`, ordre réglé directement
(`PUT /order`), mise en avant unique par année appliquée à la publication, année scolaire calculée (bascule au
1er septembre), verrou optimiste avec auteur et heure, journal, cache public vidé après validation, jeton d'aperçu à
finalité par action. Côté backoffice : `/actions` liste + éditeur côte à côte sur ordinateur (`BO-PC-Actions`), liste puis
écran plein (`BO-Mobile-Action`) au téléphone, glisser-déposer CDK et boutons Monter / Descendre. Côté site : bloc
`cjd-actions` rendu côté serveur sous le constat, onglets d'années, cartes. Extraction de `ui-segmented-tabs` (motif
présent cinq fois). Décisions : [research.md](research.md).

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Angular 22 (front)

**Primary Dependencies**: Spring Boot 4.1 (Web MVC, Security, Data JPA, Validation, Modulith, Flyway, Caffeine) ;
Angular 22, Reactive Forms typés, Angular CDK Drag & Drop, Tailwind CSS 4, Transloco. **Aucune dépendance ajoutée.**

**Storage**: PostgreSQL 18 — tables `action`, `action_result`, migration `V006__actions.sql`

**Testing**: JUnit 5, AssertJ, Testcontainers, Spring Modulith verify ; Vitest ; Playwright mobile **et** desktop ;
axe-core FR et AR

**Target Platform**: Linux VPS, Docker Compose

**Project Type**: web — monorepo `api/` + `web/` (`admin`, `site`, `ui`)

**Performance Goals**: `GET /api/public/actions` < 50 ms (cache) ; < 15 Ko de JSON pour ~40 actions ; images
`srcset` sous la ligne de flottaison (`loading="lazy"`) ; page d'accueil < 1 Mo, LCP < 2,5 s

**Constraints**: publication / ordre visibles < 60 s ; aperçu jamais en cache ni indexé ; texte brut ; WCAG 2.2 AA ;
propriétés CSS logiques ; aucun texte en dur dans `site` ; aucun défilement horizontal 360-1920 px

**Scale/Scope**: quelques dizaines d'actions par an ; 2 écrans d'administration (liste, éditeur), 1 bloc de site,
8 routes admin + 1 publique

## Constitution Check

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Paires FR/AR ; titre AR exigé pour publier (SC-002, contrainte en base) ; complétude AR visible ; aucun repli d'une langue sur l'autre ; clés `actions.*` dans `fr.json` et `ar.json`. |
| II. Mobile et desktop à égalité | ✅ | `BO-Mobile-Action` et `BO-PC-Actions` relues ; liste mobile sans planche documentée (spec § Hypothèses) ; réordonner au toucher (boutons) et au pointeur (glisser) ; E2E deux formats ; balayage des largeurs étendu. |
| III. Sobre en données | ✅ | Aucune dépendance ; images responsive en différé ; pas d'animation ajoutée. |
| IV. Accessible | ✅ | Onglets ARIA à tabindex itinérant ; alternative clavier au glisser (WCAG 2.5.7) avec annonce ; erreurs liées aux champs ; pastille « AR incomplet » textuelle ; zones ≥ 44 px. |
| V. Rien d'inventé | ✅ | Aucune donnée en migration ; repère `[À CONFIRMER]` sans action publiée ; alt manquant signalé. |
| VI. Le bureau garde la main | ✅ | Seul « Publier » / « Dépublier » / l'ordre modifient le site ; aperçu par jeton ; tout est journalisé. |
| VII. Sécurité par défaut | ✅ | ADMIN+EDITOR au niveau URL, `DELETE` ADMIN au niveau URL + `@PreAuthorize` ; CSRF ; jeton HMAC à finalité ; texte jamais interprété. |
| VIII. Simple à exploiter | ✅ | Aucune variable ni service nouveau. |
| IX. Testé avant d'être livré | ✅ | Table scénario → test (`quickstart.md`). |
| X. Fidèle aux maquettes | ✅ | Écarts listés (spec § Hypothèses, research R-09/R-10). |
| Composants répétés | ✅ | `ui-segmented-tabs` extrait (R-10) ; composants de publication réutilisés. |
| Identifiants anglais | ✅ | Glossaire complété avant le code (R-02). |
| Migrations | ✅ | Nouvelle `V006__actions.sql` ; aucune migration modifiée. |

**Post-conception** : mêmes verdicts.

## Project Structure

### Documentation

```text
specs/006-actions/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/actions-api.yaml
├── checklists/requirements.md
└── tasks.md
```

### Source Code

```text
api/src/main/java/mr/cjd/site/content/
├── api/     ActionsApi, ActionsDisplay (+ ActionCard)
├── domain/  Action, ActionContent, ActionResult, ActionValidation, ActionService, SchoolYear, ActionsChanged,
│            ActionMediaUsage
├── infra/   ActionRepository, ActionsCache, ActionAuthorizations, PreviewToken (+ finalité par action)
└── web/     ActionAdminController, PublicActionsController, dto/ (ActionAdmin, ActionInput, ActionList,
             ActionPublicationResult, OrderRequest, VersionRequest)
api/src/main/resources/db/migration/V006__actions.sql ; application.yml (+ cache actions-public)
api/src/test/java/mr/cjd/site/content/Action*Tests.java, SchoolYearTests.java

web/projects/ui/src/lib/segmented-tabs/        ui-segmented-tabs (+ spec, axe) ; export public-api.ts
web/projects/admin/src/app/pages/actions/      actions-page (liste), action-editor, actions.service, actions.models,
                                                school-year.ts (+ specs)
web/projects/admin/src/app/pages/home-page/, findings/   adoptent ui-segmented-tabs
web/projects/admin/src/app/app.routes.ts       + actions, actions/new, actions/:id
web/projects/admin/src/app/layout/navigation.ts actions : delivered
web/projects/site/src/app/actions/             actions.service, actions.resolver, actions.models
web/projects/site/src/app/components/actions/  cjd-actions (+ spec)
web/projects/site/src/app/pages/home/home.ts   + cjd-actions ; bandeau d'aperçu
web/projects/site/src/app/app.routes.ts        + resolve actions
web/projects/site/src/i18n/fr.json, ar.json    + actions.*
web/e2e/actions.spec.ts ; widths.spec.ts
docs/glossary.md                               + termes R-02
```

**Structure Decision** : module Modulith `content` (spec technique §16 : « 006 Actions → `content` ») ; dépend déjà de
`common`, `auth.api`, `media.api`.

## Périmètre

| Élément | Ici | Ailleurs |
|---|---|---|
| Actions : données, API, écrans, bloc de site, aperçu | Intégralement | — |
| Historique (lien de la maquette) | Lien vers le journal filtré si l'écran existe ; sinon masqué | SPEC 011 (journal) |
| Assemblage complet de la page d'accueil, menu par ancres | Bloc `cjd-actions` avec `id="actions"` | SPEC 008 |

## Dépendances à valider

Aucune.

## Complexity Tracking

Aucune violation. Extraction de `ui-segmented-tabs` et adoption par deux écrans livrés : coût accepté (règle « motif
présent deux fois ») ; leurs tests garantissent la non-régression.
