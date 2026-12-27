# Implementation Plan: Vues PC — connexion, comptes et paramètres

**Branch**: `031-vues-connexion-reglages` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

Les six vues existent, sauf la matrice servie par l'API. Le travail est surtout une mise en conformité sur ordinateur
(≥ 1024 px) ; la seule reprise importante est la liste des comptes, qui passe sur `ui-data-list` (SPEC 011.2). Le
téléphone ne change pas.

## Technical Context

Spec technique §2 : Java 25, Spring Boot 4.1, Spring Modulith, PostgreSQL 18 ; Angular 22 (`admin`, `ui`),
Tailwind 4 ; JUnit/Testcontainers, Vitest, Playwright. **Aucune dépendance nouvelle, aucune migration.**

## Constitution Check

| Gate | État |
|---|---|
| Spec avant code | OK |
| II. Mobile et desktop | OK : planches des deux formats citées ; téléphone inchangé, E2E dans les deux formats |
| Sécurité par rôle côté API | OK : droits inchangés ; 401/403 testés sur les routes nouvelles |
| Rien d'inventé | OK : la ville d'une session, non fournie par l'API, n'est pas affichée |

Après conception : inchangé, aucune violation.

## Écarts code ↔ planches (ordinateur)

| Vue | Existant | À faire |
|---|---|---|
| 001.5 | `login`, `bo-auth-shell` (560 px + 440 px, carrés) | Colonnes 5/6, marque « C.J.D / Backoffice », frise, titres et bouton or, format d'e-mail vérifié, texte d'envoi complété, libellé de bascule |
| 001.1 | `forgot-password`, `password` (carte), `password-form` | Panneau de la connexion, « J'ai ouvert le lien », solidité en texte, écart en direct, bouton grisé, encadré des sessions, sans « Plus tard » |
| 001.2 | `account` | En-tête, « Enregistrer » à côté du nom (grisé si inchangé), deux règles cochées, « Fermer les autres » grisé, messages de la planche |
| 001.3 | `settings/users` (tableau et panneau propres) | Liste commune, onglets, filtre « Statut », recherche, tri, sélection « Fermer les sessions », exports, fiche, confirmation, invitation, messages |
| 001.4 | matrice statique côté front | `GET /api/admin/roles`, onglets, recherche, export |
| 002.1 | `settings` | Libellés et ordre des groupes sur PC, sous-titre, aides, logo, message, sans lien « Utilisateurs » ni badges |

## Project Structure

```text
api/src/main/java/mr/cjd/site/auth/
  domain/     RolePermissionCatalog (nouveau), UserExportService (nouveau)
  web/        RolesAdminController (nouveau), UsersAdminController (export)
web/projects/admin/src/app/
  layout/     bo-auth-shell
  pages/      login, forgot-password, password, account, settings, settings/users
web/e2e/      magic-link, forgot-password, account, users, settings
```

**Structure Decision** : on étend le module `auth` et les pages existantes.

## Complexity Tracking

Aucune.
