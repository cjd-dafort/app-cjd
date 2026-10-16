# Implementation Plan: Constat et résultats

**Branch**: `005-constat-resultats` | **Date**: 2026-10-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-constat-resultats/spec.md`

## Summary

Un administrateur modifie la section « Constat » de la page d'accueil (titre et texte FR/AR, 0 à 2 chiffres de départ,
0 à 8 résultats « admis / total » avec indicateur « à confirmer ») selon le cycle **Enregistrer / Aperçu / Publier**
livré par la SPEC 004. Côté API, le constat est un **singleton** `findings` du module `content`, bâti exactement comme
`hero` : colonnes publiées + `draft jsonb`, listes ordonnées en `jsonb` (R-01), validation dans `FindingsValidation`
avec `InputNormalizer`, verrou optimiste, cache public vidé après publication, journal d'activité. Le jeton d'aperçu
reçoit une **finalité** pour que l'aperçu du constat n'ouvre pas le brouillon de l'accroche (R-04). Côté backoffice,
l'écran `/findings` suit `BO-Mobile-Constat` (cartes, onglets de langue) et `BO-PC-Constat` (tableaux FR | AR,
glisser-déposer CDK), avec boutons « Monter / Descendre » accessibles (R-08) ; la barre de publication, la pastille
d'état et la confirmation deviennent des composants partagés repris par l'écran de l'accroche (R-09). Côté site, le
bloc `cjd-findings` est rendu côté serveur sous l'accroche, avec comptage animé respectant `prefers-reduced-motion`
(R-07). Décisions : [research.md](research.md).

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Angular 22 (front)

**Primary Dependencies**: Spring Boot 4.1 (Web MVC, Security, Data JPA, Validation, Modulith, Flyway, Caffeine) ;
Angular 22, Reactive Forms typés, Angular CDK Drag & Drop (déjà en dépendance), Tailwind CSS 4, Transloco. **Aucune
dépendance ajoutée.**

**Storage**: PostgreSQL 18 — table `findings` (une ligne), migration `V005__findings.sql`

**Testing**: JUnit 5, AssertJ, Testcontainers, Spring Modulith verify ; Vitest (écran, bloc du site, directive de
comptage, composants partagés) ; Playwright mobile **et** desktop ; axe-core FR et AR

**Target Platform**: Linux VPS, Docker Compose

**Project Type**: web — monorepo `api/` + `web/` (`admin`, `site`, `ui`)

**Performance Goals**: `GET /api/public/findings` < 50 ms (cache) ; bloc < 3 Ko de JSON ; aucune image ; page
d'accueil toujours < 1 Mo et LCP < 2,5 s (le bloc est sous la ligne de flottaison)

**Constraints**: publication visible en < 60 s ; aperçu jamais en cache ni indexé ; texte brut ; WCAG 2.2 AA ;
propriétés CSS logiques ; aucun texte d'interface en dur dans `site` ; aucun défilement horizontal 360-1920 px

**Scale/Scope**: 1 ligne, ≤ 10 éléments ; 1 écran d'administration, 1 bloc de site, 4 routes admin + 1 publique

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Paires FR/AR pour chaque texte ; textes fixes du bloc dans `fr.json` **et** `ar.json` (R-12) ; aucun repli d'une langue sur l'autre. |
| II. Mobile et desktop à égalité | ✅ | Deux planches relues (`BO-Mobile-Constat`, `BO-PC-Constat`) ; deux mises en page dans un seul écran (R-08) ; toute action faisable au téléphone (boutons Monter / Descendre, suppression) et sur ordinateur (glisser, clavier) ; E2E dans les deux formats ; balayage 360-1920 px étendu à `/findings`. |
| III. Sobre en données | ✅ | Aucune dépendance ; animation maison (R-07) ; rendu serveur complet. |
| IV. Accessible | ✅ | Libellés sur chaque champ (y compris dans les tableaux), erreurs liées (`aria-describedby`), alternative clavier au glisser (WCAG 2.5.7), annonce des déplacements, `prefers-reduced-motion`, valeur finale lue par les lecteurs d'écran. Surlignage « à confirmer » doublé d'un texte (pas seulement la couleur). |
| V. Rien d'inventé | ✅ | Aucune valeur dans la migration ; repères tant que rien n'est publié ; « à confirmer » affiché entre crochets ; pastille « N à confirmer » dans le backoffice. |
| VI. Le bureau garde la main | ✅ | Seul « Publier » modifie le site ; aperçu par jeton court ; chaque enregistrement et publication journalisé. |
| VII. Sécurité par défaut | ✅ | `ADMIN` au niveau URL (403 avant lecture du corps) + `@PreAuthorize` ; CSRF ; jeton HMAC à finalité ; texte jamais interprété. |
| VIII. Simple à exploiter | ✅ | Aucune variable ni service nouveau (le secret d'aperçu existe). |
| IX. Testé avant d'être livré | ✅ | Chaque scénario → un test (table de `quickstart.md`) ; E2E P1 mobile et desktop. |
| X. Fidèle aux maquettes | ✅ | Écran et bloc relus sur l'artifact distant ; écarts documentés (champ « texte d'explication » et bouton « Enregistrer » mobile, spec § Assumptions). Couleurs des maquettes déjà en jetons (`warning`, `warning-bg`, `line-soft`, `navy-text`). |
| Règle : textes hors `fr.json`/`ar.json` | ✅ | Clés `findings.*`. |
| Règle : CSS physique interdite | ✅ | Utilitaires logiques ; le `transform-origin` du « slam » utilise `inline-start`. |
| Règle : 401 / 403 sur `/api/admin/**` | ✅ | `FindingsAuthorizationsTests` sur les 4 routes. |
| Règle : migrations rejouées | ✅ | `V005__findings.sql` ; test de migration. |
| Règle : composants répétés dans `ui` / `shared` | ✅ | Barre de publication, état, confirmation extraits (R-09) ; `ui-counted-field`, `ui-icon` réutilisés. |
| Règle : identifiants anglais | ✅ | Glossaire complété (R-02) avant le code. |

**Post-conception** : mêmes verdicts. Le changement de signature de `PreviewToken` (finalité) touche le code de la
004 ; ses tests sont adaptés, son comportement est inchangé.

## Project Structure

### Documentation (this feature)

```text
specs/005-constat-resultats/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/findings-api.yaml
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code

```text
api/src/main/java/mr/cjd/site/content/
├── api/        FindingsApi (display, toConfirmCount), FindingsDisplay
├── domain/     Findings, FindingsContent, KeyFigure, ExamResult, FindingsValidation, FindingsService,
│               PublishedFindings
├── infra/      FindingsRepository, FindingsCache, FindingsAuthorizations, PreviewToken (+ finalité)
└── web/        FindingsAdminController, PublicFindingsController, dto/ (FindingsAdmin, FindingsInput,
                FindingsPublicationResult)
api/src/main/resources/db/migration/V005__findings.sql ; application.yml (+ cache findings-public)
api/src/test/java/mr/cjd/site/content/Findings*Tests.java

web/projects/admin/src/app/shared/            bo-publish-bar, bo-publication-header, bo-confirm-dialog, api-errors (+ specs)
web/projects/admin/src/app/pages/findings/    findings.ts/.html, findings.service.ts, findings.models.ts (+ specs)
web/projects/admin/src/app/pages/home-page/   adopte les composants partagés
web/projects/admin/src/app/app.routes.ts      + route findings (roleGuard('ADMIN'))
web/projects/admin/src/app/layout/navigation.ts  findings : delivered, roles ADMIN
web/projects/site/src/app/findings/           findings.service.ts, findings.resolver.ts, findings.models.ts
web/projects/site/src/app/components/findings/   cjd-findings, count-up.ts (cjdCountUp, cjdSlam)
web/projects/site/src/app/pages/home/home.ts  + cjd-findings sous l'accroche ; bandeau d'aperçu si l'un des blocs est en aperçu
web/projects/site/src/app/app.routes.ts       + resolve findings
web/projects/site/src/i18n/fr.json, ar.json   + findings.*
web/e2e/findings.spec.ts ; widths.spec.ts (+ /findings)
docs/glossary.md                               + termes R-02
```

**Structure Decision** : structure existante ; code métier dans le module Modulith `content` (ADR-0001), qui dépend
déjà de `common`, `auth.api` et `media.api` (le constat n'utilise pas `media`).

## Périmètre

| Élément | Ici | Ailleurs |
|---|---|---|
| Constat : données, API, écran, bloc de site, aperçu | Intégralement | — |
| Compteur « à confirmer » | `FindingsApi.toConfirmCount()` | Affichage : SPEC 011 |
| Cible du lien « Voir toutes nos actions » | Ancre fixe `#actions` | SPEC 006 / 008 posent la section |
| Assemblage complet de la page d'accueil, navigation par ancres | Bloc `cjd-findings` avec `id="findings"` | SPEC 008 |

## Dépendances à valider

Aucune.

## Complexity Tracking

Aucune violation. Extraction de trois composants partagés et retouche de `home-page` : coût accepté pour respecter la
règle « motif présent deux fois » ; les tests de la 004 garantissent la non-régression.
