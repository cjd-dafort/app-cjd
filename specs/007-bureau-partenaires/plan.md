# Implementation Plan: Bureau et partenaires

**Branch**: `007-bureau-partenaires` | **Date**: 2026-10-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/007-bureau-partenaires/spec.md`

## Summary

Les éditeurs et administrateurs gèrent les **membres du bureau** (nom unique, fonction FR/AR, portrait 1:1, statut
actif / ancien, ordre) et les **partenaires** (nom, logo, lien facultatif, visible, ordre) ; les administrateurs
modifient les **quatre textes « Devenir partenaire »** (lignes fixes). **Publication immédiate** : pas de colonne
`draft`, pas d'aperçu (différence voulue avec 004-006). Côté API, nouveau module Modulith `team` (déjà déclaré dans
`package-info`) : tables `board_member`, `partner`, `audience`, migration `V007__team.sql` ; ordre par `PUT …/order` ;
verrou optimiste avec auteur et heure ; cache public vidé après validation ; droits au niveau de l'URL (suppression =
ADMIN, publics = ADMIN en écriture). Côté backoffice : écran `/board` (onglets Bureau / Partenaires au téléphone,
cartes côte à côte sur ordinateur), formulaires en feuille (téléphone) / panneau (ordinateur). Côté site : trois blocs
rendus côté serveur (`cjd-team`, `cjd-partners`, `cjd-audiences`). Décisions : [research.md](research.md).

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Angular 22 (front)

**Primary Dependencies**: Spring Boot 4.1 (Web MVC, Security, Data JPA, Validation, Modulith, Flyway, Caffeine) ;
Angular 22, Reactive Forms typés, Angular CDK Drag & Drop, Tailwind CSS 4, Transloco. **Aucune dépendance ajoutée.**

**Storage**: PostgreSQL 18 — tables `board_member`, `partner`, `audience` ; migration `V007__team.sql`

**Testing**: JUnit 5, AssertJ, Testcontainers, Spring Modulith verify ; Vitest ; Playwright mobile **et** desktop ;
axe-core FR et AR

**Target Platform**: Linux VPS, Docker Compose

**Project Type**: web — monorepo `api/` + `web/` (`admin`, `site`, `ui`)

**Performance Goals**: `GET /api/public/team|partners|audiences` < 50 ms (cache) ; < 10 Ko de JSON chacun ; images
`srcset` en différé sous la ligne de flottaison ; LCP < 2,5 s

**Constraints**: changement visible < 60 s ; texte brut ; WCAG 2.2 AA ; propriétés CSS logiques ; aucun texte en dur
dans `site` ; aucun défilement horizontal 360-1920 px

**Scale/Scope**: ~10 membres, ~20 partenaires, 4 publics ; 1 écran d'administration (+ 3 formulaires), 3 blocs de site,
≈ 14 routes admin + 3 publiques

## Constitution Check

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Fonctions et publics en paires FR/AR ; nom propre unique (R-01) ; aucun repli d'une langue sur l'autre ; clés `team.*`, `partners.*`, `audiences.*` dans `fr.json` et `ar.json`. |
| II. Mobile et desktop à égalité | ✅ | `BO-Mobile-Bureau` et `BO-PC-Bureau` relues ; formulaires et publics au mobile sans planche (spec § Hypothèses) ; réordonner au toucher (boutons) et au pointeur (glisser) ; E2E deux formats. |
| III. Sobre en données | ✅ | Aucune dépendance ; logos et portraits responsive en différé. |
| IV. Accessible | ✅ | Alternative clavier au glisser (WCAG 2.5.7) avec annonce ; erreurs liées aux champs ; zones ≥ 44 px ; lien externe annoncé « nouvel onglet ». |
| V. Rien d'inventé | ✅ | Aucune donnée en migration (les noms de la maquette ne sont pas repris) ; repère `[À CONFIRMER]` sans membre ni partenaire ; les quatre publics sont créés **vides** par la migration (clés fixes seulement), à remplir par un administrateur. |
| VI. Le bureau garde la main | ✅ | Publication immédiate décidée par la spec ; tout est journalisé. |
| VII. Sécurité par défaut | ✅ | `DELETE` et écriture des publics = ADMIN au niveau URL + `@PreAuthorize` ; CSRF ; lien limité à `http(s)` (R-05) ; `rel="noopener noreferrer"` ; texte jamais interprété. |
| VIII. Simple à exploiter | ✅ | Aucune variable ni service nouveau. |
| IX. Testé avant d'être livré | ✅ | Table scénario → test (`quickstart.md`). |
| X. Fidèle aux maquettes | ✅ | Écarts listés (R-08). |
| Composants répétés | ✅ | Liste ordonnable (monter / descendre / glisser) déjà dans les actions : extraction en `ui-sortable-list` (R-07). |
| Identifiants anglais | ✅ | Glossaire complété avant le code (R-02). |
| Migrations | ✅ | Nouvelle `V007__team.sql` ; aucune migration modifiée. |

**Post-conception** : mêmes verdicts.

## Project Structure

### Documentation

```text
specs/007-bureau-partenaires/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/team-api.yaml
├── checklists/requirements.md
└── tasks.md
```

### Source Code

```text
api/src/main/java/mr/cjd/site/team/
├── api/     TeamDisplay, PartnersDisplay, AudiencesDisplay (lecture publique, par langue)
├── domain/  BoardMember, Partner, Audience, BoardMemberService, PartnerService, AudienceService, TeamValidation,
│            TeamChanged, TeamMediaUsage
├── infra/   BoardMemberRepository, PartnerRepository, AudienceRepository, TeamCache, TeamAuthorizations
└── web/     BoardMemberAdminController, PartnerAdminController, AudienceAdminController,
             PublicTeamController, dto/ (BoardMemberAdmin, BoardMemberInput, PartnerAdmin, PartnerInput,
             AudienceAdmin, AudienceInput, OrderRequest)
api/src/main/resources/db/migration/V007__team.sql ; application.yml (+ cache team-public)
api/src/test/java/mr/cjd/site/team/*Tests.java

web/projects/ui/src/lib/sortable-list/          ui-sortable-list (+ spec, axe) ; export public-api.ts
web/projects/admin/src/app/pages/board/         board-page, board-member-form, partner-form, audience-form,
                                                 board.service, board.models (+ specs)
web/projects/admin/src/app/pages/actions/       adopte ui-sortable-list
web/projects/admin/src/app/app.routes.ts        + board
web/projects/admin/src/app/layout/navigation.ts board : delivered
web/projects/site/src/app/team/                 team.service, team.resolver, team.models
web/projects/site/src/app/components/team/      cjd-team, cjd-partners, cjd-audiences (+ specs)
web/projects/site/src/i18n/fr.json, ar.json     + team.*, partners.*, audiences.*
web/e2e/board.spec.ts ; widths.spec.ts
docs/glossary.md                                + termes R-02
```

**Structure Decision** : module Modulith `team` (spec technique §16 : « 007 → `team` ») ; dépend de `common`,
`auth.api`, `media.api`.

## Périmètre

| Élément | Ici | Ailleurs |
|---|---|---|
| Membres, partenaires, publics : données, API, écrans, blocs de site | Intégralement | — |
| Historique (« Anciens membres » conservés) | Liste des anciens membres | SPEC 011 (journal) |
| Assemblage de la page d'accueil, menu par ancres | Blocs avec `id="team"`, `id="partners"`, `id="audiences"` | SPEC 008 |

## Dépendances à valider

Aucune.

## Complexity Tracking

Aucune violation. Extraction de `ui-sortable-list` et adoption par l'écran Actions : coût accepté (règle « motif
présent deux fois »).
