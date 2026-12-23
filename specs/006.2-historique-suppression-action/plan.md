# Implementation Plan: Historique et suppression d'une action

**Branch**: `006.2-historique-suppression-action` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006.2-historique-suppression-action/spec.md`

## Summary

Chaque création, enregistrement modifiant le contenu, publication et restauration d'une action laisse une **version**
(instantané complet `ActionContent`, au format du brouillon de la SPEC 006) dans une nouvelle table `action_revision`,
écrite dans la même transaction que l'opération. Une page « Historique » du backoffice (`actions/:id/history`, mobile
et desktop) liste les versions avec leurs rôles calculés (« Version de travail · Non publiée », « Publiée · En
ligne », anciennes versions), le résumé des changements (calculé par l'API, mis en phrases par le backoffice) et le
bouton « Restaurer », qui recopie une ancienne version dans la version de travail sans rien publier (verrou optimiste,
journal `action.restored`). La suppression, déjà livrée par la 006, garde son API ; sa confirmation est alignée sur
les planches et les versions partent en cascade. Les actions existantes reçoivent leurs versions initiales dans la
migration. Décisions : [research.md](research.md).

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Angular 22 (front)

**Primary Dependencies**: Spring Boot 4.1 (Web MVC, Security, Data JPA, Modulith, Flyway) ; Angular 22, Tailwind CSS 4.
**Aucune dépendance ajoutée.**

**Storage**: PostgreSQL 18 — nouvelle table `action_revision`, migration `V006_2__action_revisions.sql`
(`out-of-order: true` déjà actif)

**Testing**: JUnit 5, AssertJ, Testcontainers, Spring Modulith verify ; Vitest ; Playwright mobile **et** desktop ;
axe-core

**Target Platform**: Linux VPS, Docker Compose

**Project Type**: web — monorepo `api/` + `web/` (`admin`)

**Performance Goals**: historique d'une page (20 versions) < 100 ms ; écriture d'une version < 5 ms de plus par
enregistrement

**Constraints**: restauration sans effet sur le site avant « Publier » ; atomicité opération + version + journal ;
WCAG 2.2 AA ; propriétés CSS logiques ; aucun défilement horizontal 360-1920 px ; migration compatible N-1

**Scale/Scope**: quelques dizaines d'actions, quelques dizaines de versions chacune ; 2 routes admin nouvelles, 1 écran
nouveau, 2 écrans retouchés (éditeur mobile et desktop)

## Constitution Check

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Versions FR et AR ensemble ; résumés nommant la langue ; extraits AR en `dir="rtl"` ; texte de suppression « en français et en arabe ». Backoffice en français (aucune clé `site`). |
| II. Mobile et desktop à égalité | ✅ | `BO-Mobile-Action-Historique` et `BO-PC-Action-Historique` ; feuille du bas et dialogue ; E2E deux formats. |
| III. Sobre en données | ✅ | Pagination par 20 ; aucun instantané envoyé au front ; aucune dépendance. |
| IV. Accessible | ✅ | Frise en `<ol>` ; « Restaurer » nommé par version ; dialogue modal qui garde et rend le focus ; zones ≥ 44 px. |
| V. Rien d'inventé | ✅ | Versions initiales tirées des seules données existantes ; aucune version antérieure fabriquée. |
| VI. Le bureau garde la main | ✅ | Restaurer ne publie rien ; tout est journalisé ; suppression confirmée. |
| VII. Sécurité par défaut | ✅ | Routes sous `/api/admin/actions/**` (ADMIN, EDITOR au niveau URL) ; DELETE ADMIN inchangé ; CSRF ; versions d'une autre action refusées (404) ; tests 401/403. |
| VIII. Simple à exploiter | ✅ | Ni variable, ni service, ni tâche planifiée. |
| IX. Testé avant d'être livré | ✅ | Table scénario → test dans [quickstart.md](quickstart.md). |
| X. Fidèle aux maquettes | ✅ | Écarts listés (research R-10), soumis à `verification-maquette`. |
| Composants répétés | ✅ | `bo-confirm-dialog` réutilisé (variante feuille du bas à vérifier, R-08) ; pastilles et cartes existantes. |
| Identifiants anglais | ✅ | Glossaire complété avant le code (R-11). |
| Migrations | ✅ | Nouvelle migration, ajout seul ; aucune migration existante modifiée. |

**Post-conception** : mêmes verdicts.

## Project Structure

### Documentation

```text
specs/006.2-historique-suppression-action/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/action-revisions-api.yaml
├── checklists/requirements.md
└── tasks.md            (/speckit-tasks)
```

### Source Code

```text
api/src/main/resources/db/migration/V006_2__action_revisions.sql   table + versions initiales
api/src/main/java/mr/cjd/site/content/
├── domain/  ActionRevision, RevisionKind, RevisionChanges (+ Change) ; ActionService (+ history, restore,
│            écriture des versions dans create/save/publish)
├── infra/   ActionRevisionRepository
└── web/     ActionAdminController (+ GET revisions, POST restore) ; dto/ RevisionPage, RevisionView, RestoreResult
api/src/test/java/mr/cjd/site/content/ ActionRevisionTests, ActionRevisionSecurityTests,
                                       ActionRevisionMigrationTests, ActionDeletionTests

web/projects/admin/src/app/pages/actions/
├── action-history.ts/.html (+ spec)       écran Historique (mobile + desktop)
├── revision-summary.ts (+ spec)           mise en phrases des changements, dates relatives
├── action-editor.ts/.html (+ spec)        lien « Historique », garde avant de quitter, confirmation de suppression
├── actions.service.ts, actions.models.ts  + revisions(), restore()
└── actions-page.ts/.html                  masque la liste quand l'historique est ouvert (desktop)
web/projects/admin/src/app/app.routes.ts   + actions/:id/history
web/projects/admin/src/app/shared/bo-confirm-dialog.ts   variante feuille du bas < 1024 px si absente
web/e2e/action-history.spec.ts             US1 + US2, mobile et desktop
docs/glossary.md                           + revision, restore, history
```

**Structure Decision** : module Modulith `content`, comme la 006 ; aucune nouvelle dépendance entre modules (la
vérification de la photo passe par `media.api`, déjà utilisée).

## Périmètre

| Élément | Ici | Ailleurs |
|---|---|---|
| Versions, historique, restauration | Intégralement | — |
| Confirmation de suppression | Texte et présentation | API et journal : SPEC 006 (livrés) |
| Abandonner d'un geste les modifications non publiées | Non (`[À CONFIRMER]`) | — |
| Garde des modifications non enregistrées pour toute la navigation | Non : seulement le lien « Historique » | à spécifier |
| Historique des autres contenus (actualités, accroche…) | Non | specs à venir |

## Dépendances à valider

Aucune.

## Complexity Tracking

Aucune violation.
