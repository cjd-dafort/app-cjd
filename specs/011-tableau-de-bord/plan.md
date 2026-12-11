# Implementation Plan: Tableau de bord et journal d'activité

**Branch**: `011-tableau-de-bord` | **Date**: 2026-12-11 (réécrit d'après le code livré des SPEC 001 à 022) | **Spec**: `specs/011-tableau-de-bord/spec.md`

## Summary

Remplacer le squelette de l'accueil du backoffice par le tableau de bord des planches `BO-Mobile-Accueil` et `BO-PC-Accueil`, servi par **une seule requête** `GET /api/admin/dashboard`. L'API calcule la liste « À faire » à la lecture, à partir des interfaces publiques des modules (aucun compteur stocké), filtre la liste et le fil d'activité par rôle, et ajoute pour les rôles éditoriaux les actions de l'année scolaire en cours et les messages récents (desktop). Le journal (`audit_log`) existe depuis la SPEC 001 et chaque module y écrit déjà par l'événement `ActivityPerformed` : la SPEC 011 ajoute sa lecture (fil, écran administrateur filtrable) et sa règle de conservation (purge planifiée).

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 ; TypeScript, Angular 22 (zoneless, signals)

**Primary Dependencies**: Spring Data JPA, JdbcClient, Flyway, Spring Modulith (interfaces nommées `api`) ; Angular Router, Tailwind 4. **Aucune dépendance nouvelle.**

**Storage**: PostgreSQL. Table `audit_log` existante (V001, renommée en V004.1). Migration `V011__audit_log.sql` : index pour le filtre par auteur et pour la purge par type.

**Testing**: JUnit 5 + Testcontainers (API), Vitest (front), Playwright mobile 390 px et desktop 1440 px.

**Target Platform**: backoffice SPA installable (SPEC 018), mobile et desktop à égalité.

**Project Type**: web (monorepo `api/` et `web/`).

**Performance Goals**: SC-001 : tableau de bord en moins d'1 s sur mobile ; une requête HTTP, requêtes SQL bornées (comptages et `LIMIT`).

**Constraints**: filtrage par rôle dans l'API (l'interface masque seulement) ; aucun accès aux tables d'un autre module (sauf `audit_log`, table commune de `common`) ; propriétés CSS logiques ; zones tactiles ≥ 44 px.

**Scale/Scope**: quelques milliers d'entrées de journal par an ; quelques dizaines de contenus.

## Constitution Check

| Principe | Application |
|---|---|
| Spec d'abord | Clarifications du 2026-12-11 notées dans la spec ; rien hors FR-001 à FR-007. |
| Mobile et desktop à égalité (II) | Un seul écran, deux mises en page (`lg:`) ; E2E aux deux formats ; balayage 360–1920 px existant (`widths.spec.ts`) étendu à l'accueil. |
| Bilingue | Backoffice en français seulement (spec technique §9) ; aucun texte du site public touché. |
| Rien d'inventé | Aucun compteur fictif : un module absent ou un rôle non concerné ne produit aucun élément ; prénom absent → « Bonjour ». |
| Identifiants anglais (ADR-0008) | `/api/admin/dashboard`, `/api/admin/audit-log`, `TodoItem`, `DashboardService` ; glossaire complété (« À faire » → `Todo`). |
| Modularité | `dashboard` lit `content.api`, `messages.api`, `settings.api`, `cashbook.api`, `members.api`, `auth.api` ; test Modulith `ModulesTests`. |
| Sécurité | Routes réservées aux rôles connectés ; journal complet `ADMIN` seulement ; contenu des messages limité aux rôles qui y ont accès. |

## Project Structure

```text
api/src/main/java/mr/cjd/site/
├── content/api/ContentTodoApi.java        # brouillons, AR manquant, actions de l'année (nouveau)
├── content/domain/ContentTodoService.java
├── messages/api/MessagesApi.java          # + recent(limit)
├── settings/api/SettingsApi.java          # + labelsToComplete()
├── cashbook/api/CashTodoApi.java          # dépenses en attente, rejetées (nouveau)
├── members/api/DuesTodoApi.java           # cotisations en retard (nouveau)
└── dashboard/
    ├── domain/DashboardService.java       # agrégation et filtrage par rôle
    ├── domain/ActivityScope.java          # catégories du journal (éditorial, finance, administration)
    ├── infra/AuditLogQueries.java         # lecture du journal (JdbcClient)
    ├── infra/AuditLogRetention.java       # purge planifiée (FR-003)
    └── web/DashboardController.java, AuditLogController.java, CountersController.java (existant)
api/src/main/resources/db/migration/V011__audit_log.sql

web/projects/ui/src/lib/activity-feed/     # fil d'activité (accueil et journal)
web/projects/ui/src/lib/relative-date/     # dates relatives FR (FR-004)
web/projects/admin/src/app/pages/dashboard/ # remplace pages/home
web/projects/admin/src/app/pages/activity/  # journal administrateur
web/e2e/dashboard.spec.ts
```

**Structure Decision** : paquet `dashboard` en couches `domain` / `infra` / `web` comme les autres modules (et non `api`/`internal` du premier jet : personne n'appelle le tableau de bord). L'enregistrement des activités reste l'événement `ActivityPerformed` de `common`, déjà branché dans tous les modules : T016 du premier jet est sans objet.

## Complexity Tracking

Aucune violation. Seul écart à la maquette : un élément « À faire » par type **et** par sorte de contenu (ex. « 1 brouillon d'action », « 1 brouillon d'actualité ») au lieu d'une ligne fusionnée, pour que chaque lien mène à l'écran de traitement (SC-002). Détail dans `research.md` R-03.
