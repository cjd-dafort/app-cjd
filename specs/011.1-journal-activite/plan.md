# Implementation Plan: Journal d'activité

**Branch**: `011.1-journal-activite` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/011.1-journal-activite/spec.md`

## Summary

L'écran `/activity` et la route `/api/admin/audit-log` livrés par la SPEC 011 sont étendus, sans second journal. La table
`audit_log` reçoit le détail, les changements avant / après et un texte de recherche calculé par PostgreSQL. L'événement
`ActivityPerformed` transporte ces données ; les modules qui ne montraient pas l'ancienne valeur (comptes, caisse,
subventions, barème, contenus) sont complétés. Un catalogue unique donne à chaque activité sa phrase française et son
domaine. L'écran suit les planches : tableau sur ordinateur, liste par jour au téléphone, filtres, recherche et export CSV
dans les deux formats. Décisions : [research.md](research.md).

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Angular 22 (front)

**Primary Dependencies**: Spring Boot 4.1 (Web MVC, Security, JDBC, Modulith, Flyway) ; Angular 22, Tailwind CSS 4.
**Aucune dépendance ajoutée**, ni extension PostgreSQL.

**Storage**: PostgreSQL 18 — migration `V011_1__audit_log_details.sql`, ajout seul (`out-of-order: true` déjà actif)

**Testing**: JUnit 5, AssertJ, Testcontainers, Spring Modulith verify ; Vitest ; Playwright mobile **et** desktop ; axe-core

**Target Platform**: Linux VPS, Docker Compose

**Project Type**: web — monorepo `api/` + `web/` (`admin`, `ui`)

**Performance Goals**: liste, filtre ou recherche affichés en moins de 2 s sur mobile avec 50 000 lignes (SC-004) ; API p95
< 200 ms

**Constraints**: fil de l'accueil, historique d'une opération et purge inchangés ; aucun nom de membre, e-mail ni contenu de
message ; WCAG 2.2 AA ; propriétés CSS logiques ; aucun défilement horizontal de 360 à 1920 px ; migration compatible N-1

**Scale/Scope**: moins de 10 comptes, 50 000 activités sur 24 mois ; 1 route étendue, 2 nouvelles, 1 écran refait, une
quinzaine de services touchés

## Constitution Check

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Backoffice en français (aucune clé `site`) ; valeurs arabes isolées, dans le bon sens (R-07). |
| II. Mobile et desktop à égalité | ✅ | `BO-Mobile-Journal` et `BO-PC-Journal` ; recherche et export ajoutés sur mobile ; E2E deux formats. |
| III. Sobre en données | ✅ | Pages de 50 ; recherche côté serveur ; aucune dépendance. |
| IV. Accessible | ✅ | Tableau et groupes de jours annoncés ; résultats annoncés ; domaine écrit ; zones ≥ 44 px ; axe. |
| V. Rien d'inventé | ✅ | Anciennes lignes affichées avec leur libellé ; appareil inconnu omis. |
| VI. Le bureau garde la main | ✅ | Chaque modification montre avant et après ; journal en lecture seule. |
| VII. Sécurité par défaut | ✅ | ADMIN sur les quatre routes, tests 401/403 ; données minimisées, `ActivityPrivacyTests` (R-06). |
| VIII. Simple à exploiter | ✅ | Ni service, ni variable, ni extension. |
| IX. Testé avant d'être livré | ✅ | Table scénario → test dans [quickstart.md](quickstart.md). |
| X. Fidèle aux maquettes | ✅ | Écarts listés (R-10), soumis à `verification-maquette`. |
| Composants répétés | ✅ | `ui-avatar` et `ui-badge` réutilisés ; `saveBlob` partagé. |
| Identifiants anglais | ✅ | Glossaire complété avec ce plan. |
| Migrations | ✅ | Nouvelle migration, ajout seul ; aucune migration existante modifiée. |

**Post-conception** : mêmes verdicts. Aucune dérogation à justifier.

## Project Structure

### Documentation

```text
specs/011.1-journal-activite/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/audit-log-api.yaml
├── checklists/requirements.md
└── tasks.md                    # /speckit-tasks
```

### Source Code

```text
api/src/main/
├── resources/db/migration/V011_1__audit_log_details.sql
└── java/mr/cjd/site/
    ├── common/       ActivityPerformed (étendu), ActivityChange (nouveau), AuditLogListener
    ├── dashboard/
    │   ├── domain/   ActivityCatalog, ActivityDomain, AuditLogEntry, AuditLogFilter, AuditLogService (nouveaux)
    │   ├── infra/    AuditLogQueries (filtres, recherche), AuditLogCsv (nouveau)
    │   └── web/      AuditLogController (filtres, export)
    ├── auth/         UserManagementService, ProfileService, LoginService, LinkConsumptionService,
    │                 RevocationSessions, AuthController
    ├── settings/     SettingsService
    ├── cashbook/     AccountService, CategoryService, TransactionService (après la PR #66)
    ├── members/      MemberService, DueService, DuePaymentService, DueScaleService, MemberPhotoService, api/
    ├── cards/        CardService
    ├── reports/      GrantService, AllocationService, TransparencyService, ExportLog
    ├── content/      ActionService, NewsService, HeroService, FindingsService, AboutService
    └── team/, media/, messages/     détail des activités

web/projects/
├── ui/src/lib/relative-date/        activityMoment, dayHeading
├── ui/src/lib/badge/                teinte `error-soft` (pastille « Cartes »)
├── ui/src/lib/activity-feed/        retrait du mode `exact`, sans usage
└── admin/src/app/
    ├── shared/save-blob.ts          déplacé de pages/cards
    └── pages/activity/              activity-page, activity-filters, activity-table, activity-day-list,
                                     activity-detail, period, activity.service, activity.models
web/e2e/activity.spec.ts             mobile et desktop
```

**Structure Decision** : la lecture du journal quitte `DashboardService` pour `AuditLogService`, dans le même module ; le
tableau de bord garde le fil d'activité.

## Ordre de réalisation

1. **Socle** : migration, `ActivityChange`, événement, écouteur, catalogue et son test de complétude.
2. **US1** : comptes et rôles d'abord (test indépendant de la spec), puis les autres modules ; liste et écran dans les deux
   formats. La partie « opérations de caisse » attend la PR #66.
3. **US2** : domaine, période, activités automatiques, recherche, réinitialisation.
4. **US3** : export et son inscription au journal.
5. **Finition** : confidentialité, 50 000 lignes, largeurs, axe, Lighthouse, puis revues et `verification-maquette`.

## Risques

| Risque | Parade |
|---|---|
| PR #66 (SPEC 013.1) non fusionnée | Seule la partie « opérations » en dépend ; elle est isolée dans sa propre tâche. |
| CI en échec au bout de 8 s, y compris sur des PR fusionnées (#65) | Cause à chercher à part ; d'ici là, `verify`, `build` et `test` en local font foi. |
| Un module oublie son détail ou son code | Test de complétude du catalogue ; repli sur `label` et sur « Autre ». |
| Fuite de donnée personnelle par un nouveau détail | `ActivityPrivacyTests` sur chaque type ; `revue-securite`. |
| Tests existants qui vérifient `label` | `label` n'est pas modifié. |
| Repli Java différent du repli SQL | Test croisé des deux sur le même jeu de textes. |

## Complexity Tracking

Aucune dérogation.
