# Implementation Plan: Utilisateurs et rôles (SPEC 001.3)

**Branch**: `001.3-utilisateurs-roles` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)
**Input**: `specs/001.3-utilisateurs-roles/spec.md`, `docs/specs-input/001.3-utilisateurs-roles/plan-input.md`

## Summary

La SPEC 001 a déjà livré l'essentiel côté API (`auth/web/UsersAdminController`, `UserManagementService` : liste,
invitation, changement de rôle, désactivation/réactivation, garde du dernier administrateur, journal) et un écran
`/settings/users` relié depuis les Paramètres. Cette spec **complète** l'existant pour coller aux planches
`BO-PC-Utilisateurs` / `BO-Mobile-Utilisateurs` :

1. API : fermeture de toutes les sessions d'un compte (`DELETE /api/admin/users/{id}/sessions`) et indicateur
   `invitationExpired` dans la liste.
2. Front : refonte de l'écran en deux onglets (Comptes · Rôles et permissions), filtres (Tous, Administrateurs,
   Éditeurs, Trésoriers, Invitations), panneau « Gérer le compte » (radios de rôle, Accès), panneau « Inviter un
   membre », matrice des permissions en lecture seule ; entrée de menu Réglages (PC) et Plus (mobile) vérifiées.

Aucune migration de base de données.

## Technical Context

**Language/Version**: Java 25 (Spring Boot 4.1, Spring Modulith) ; TypeScript (Angular 22)
**Primary Dependencies**: existantes uniquement (Spring Security, Spring Session JDBC, Transloco, Tailwind) ; aucune ajoutée
**Storage**: PostgreSQL ; tables `users`, `login_tokens`, sessions existantes ; aucune modification de schéma
**Testing**: JUnit 5 + Testcontainers (API), Vitest (composants), Playwright mobile 390 px ET desktop 1440 px
**Target Platform**: backoffice PWA (`web/projects/admin`)
**Project Type**: web (monorepo `api/` + `web/`)
**Performance Goals**: liste < 50 comptes ; affichage immédiat (budget front existant)
**Constraints**: FR/AR + RTL, propriétés CSS logiques, jetons de design, aucun défilement horizontal 360–1920 px
**Scale/Scope**: une page, deux onglets, deux panneaux ; 1 route API nouvelle, 1 champ de DTO nouveau

## Constitution Check

| Principe | Statut | Note |
|---|---|---|
| I. Bilingue à égalité | ✅ | toutes les chaînes en clés Transloco FR et AR |
| II. Mobile et desktop à égalité | ✅ | les deux planches livrées et testées ensemble |
| III. Sobre en données | ✅ | aucun nouveau champ personnel |
| IV. Accessible | ✅ | `tablist`/`tab`, `radiogroup`, cellules de matrice avec `aria-label` (Autorisé / Non autorisé) |
| V. Rien d'inventé | ✅ | aucun contenu ; libellés de la maquette |
| VI. Le bureau garde la main | ✅ | chaque action journalisée (FR-011) ; nouvel événement `SESSIONS_REVOKED` |
| VII. Sécurité par défaut | ✅ | `hasRole('ADMIN')` sur le contrôleur ; tests 401/403 de la nouvelle route |
| VIII. Simple à exploiter | ✅ | pas de migration, pas de dépendance |
| IX. Testé avant d'être livré | ✅ | un test par scénario d'acceptation |
| X. Fidèle aux maquettes | ⚠️ | écart de contenu de la matrice : voir research.md R3 (soumis à l'utilisateur) |

Aucune violation ; pas de Complexity Tracking. Re-vérifié après la phase 1 : inchangé.

## Project Structure

### Documentation (this feature)

```text
specs/001.3-utilisateurs-roles/
├── plan.md  research.md  data-model.md  quickstart.md
├── contracts/users-admin-api.md
└── tasks.md   (/speckit-tasks)
```

### Source Code (repository root)

```text
api/src/main/java/mr/cjd/site/auth/
├── domain/UserManagementService.java   # + revokeSessions(actor, id), calcul invitationExpired
├── infra/LoginTokenRepository.java     # + requête des invitations en cours par utilisateur
├── web/UsersAdminController.java       # + DELETE /{id}/sessions
└── web/dto/UserDto.java                # + invitationExpired
api/src/test/java/mr/cjd/site/auth/     # tests d'intégration (scénarios US1–US3, 401/403)

web/projects/admin/src/app/
├── pages/settings/users/               # écran refondu : onglets, filtres, panneaux, matrice
│   ├── users.ts / users.html / users.service.ts / users.models.ts
│   └── role-permissions.ts             # matrice statique rôle × fonction (lecture seule)
├── pages/more/more.html                # entrée « Utilisateurs et rôles » (mobile, admin seulement)
└── layout/navigation.ts                # entrée Réglages (desktop), déjà présente : vérifiée
web/projects/admin/src/i18n/{fr,ar}.json   # nouvelles clés
web/e2e/ (Playwright)                   # parcours mobile ET desktop
```

**Structure Decision**: on étend le module `auth` et l'écran existant `pages/settings/users` ; la route reste
`/settings/users` (déjà en place, conforme à « menu Réglages »), voir research.md R1.

## Complexity Tracking

Sans objet.
