# Implementation Plan: Vues PC — menu, tableau de bord et journal

**Branch**: `030-vues-menu-tableau-de-bord` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

Une grande partie est livrée. Menu : ajustements du front. Tableau de bord : nouvelle disposition sur ordinateur,
réponse agrégée étendue et recherche globale. Journal : passage sur la liste commune `ui-data-list` (SPEC 011.2). Le
téléphone ne change pas.

## Technical Context

Spec technique §2 : Java 25, Spring Boot 4.1, Spring Modulith, PostgreSQL 18 ; Angular 22 (projets `admin`, `ui`),
Tailwind 4 ; JUnit/Testcontainers, Vitest, Playwright. **Aucune dépendance nouvelle, aucune migration.**

**Performance** : tableau de bord < 1 s en une requête ; journal < 2 s sur 50 000 lignes (SPEC 011.1).

## Constitution Check

| Gate | État |
|---|---|
| Spec avant code | OK |
| II. Mobile et desktop | OK : planches des deux formats citées ; téléphone inchangé, E2E dans les deux formats |
| Sécurité par rôle côté API | OK : blocs non autorisés non calculés ; 401/403 testés sur les routes nouvelles |
| Rien d'inventé | OK : donnée absente en `[À CONFIRMER]` |

Après conception : inchangé, aucune violation.

## Project Structure

```text
api/src/main/java/mr/cjd/site/
  dashboard/        DashboardService (repères, comptes, tâches), SearchService + SearchController,
                    AuditLogController/Service/Queries (onglets, tri, ids, export Excel et PDF)
  cashbook/api/     CashTodoApi étendue (soldes, mois à clôturer)
  members/api/      DuesTodoApi étendue (montant dû), recherche et effectifs des membres
  cards/api/        CardTodoApi (cartes à générer), nouvelle interface
  content/api/      titres des actions et actualités pour la recherche
web/projects/admin/src/app/
  layout/           navigation, bo-sidebar, sidebar-state
  pages/dashboard/  disposition PC, recherche (dashboard-search), todo-links
  pages/activity/   liste commune sur PC (activity-list), fiche ; liste par jour conservée au téléphone
web/e2e/            navigation, sidebar, dashboard, activity
```

**Structure Decision** : on étend les modules et pages existants ; le module `dashboard` ne lit les autres que par
leurs interfaces `api` (Modulith).

## Complexity Tracking

Aucune.
