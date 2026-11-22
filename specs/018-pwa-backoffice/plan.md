# Implementation Plan: Backoffice installable (PWA)

**Branch**: `018-pwa-backoffice` | **Date**: 2026-11-01 | **Spec**: `specs/018-pwa-backoffice/spec.md`

## Summary

Rendre `/admin/` installable : manifeste, icônes, `theme-color`, et service worker qui ne met en cache que la coque statique. Hors connexion, seule la coque et un message « Hors connexion » sont servis.

## Technical Context

**Language/Version**: TypeScript (Angular 22, projet `admin`)

**Primary Dependencies**: `@angular/service-worker` (justification ci-dessous)

**Storage**: aucun (cache du navigateur seulement, coque statique)

**Testing**: Vitest (configuration du service worker), Playwright (installabilité et hors connexion), Lighthouse CI (« installable »)

**Target Platform**: Chrome Android et Safari iOS, navigateurs récents sur ordinateur

**Project Type**: web (frontend Angular, serveur Caddy)

**Performance Goals**: aucune régression des seuils NFR-01 à NFR-03 (SPEC 016)

**Constraints**: aucune réponse `/api/**`, `/media/**` ni justificatif mise en cache

**Scale/Scope**: une application (backoffice), une page d'accueil, une icône

## Constitution Check

- Maquettes : aucune nouvelle planche ; la coque reste celle de la SPEC 016 (mobile et desktop à égalité).
- Dépendance : `@angular/service-worker` est maintenu par l'équipe Angular, sous licence MIT, et déjà dans l'écosystème du projet. Il est standard pour une PWA Angular. Il est ajouté sans demande, comme le prévoit CLAUDE.md, et justifié ici et dans le message de commit.
- Aucune violation.

## Project Structure

Documentation : `specs/018-pwa-backoffice/` (spec.md, plan.md, tasks.md, checklists/).

```text
web/projects/admin/
├── ngsw-config.json                  # coque seulement : index, assets, icônes
├── public/manifest.webmanifest       # nom, couleurs #0A2A5E / #F5B400, start_url /admin/, scope /admin/
├── public/icons/                     # 192, 512, maskable (générées depuis le logo SPEC 002)
└── src/app/app.config.ts             # provideServiceWorker('ngsw-worker.js', ...)
web/projects/admin/src/index.html     # theme-color, lien manifeste
infra/Caddyfile                       # manifest et ngsw-worker.js sans cache long
```

**Structure Decision** : configuration limitée au projet `admin` ; le site public n'est pas concerné.

## Complexity Tracking

Aucune violation à justifier.
