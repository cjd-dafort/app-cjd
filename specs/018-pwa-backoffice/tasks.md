# Tasks: Backoffice installable (PWA)

**Input**: spec.md, plan.md

## Phase 1: Setup

- [X] T001 Installer `@angular/service-worker` dans `web/package.json`.
- [X] T002 Configurer `admin` avec `ngsw-config.json` dans `web/angular.json`.
- [X] T003 Ajouter les assets PWA dans `web/projects/admin/public/`.

## Phase 2: Foundational

- [X] T004 Ajouter `manifest.webmanifest` avec nom, couleurs, start_url, scope et icônes.
- [X] T005 Ajouter `theme-color` dans `web/projects/admin/src/index.html`.
- [X] T006 Créer `ngsw-config.json` avec des assets statiques uniquement.
- [X] T007 Exclure explicitement `/api/**` et `/media/**` du service worker.
- [X] T008 Activer `provideServiceWorker` uniquement hors mode développement.

## Phase 3: User Story 1 — Installation

- [X] T009 Ajouter les bannières d’installation et iOS dans `bo-shell.ts`.
- [X] T010 Ajouter la détection `beforeinstallprompt` dans `pwa.service.ts`.
- [X] T011 Ajouter les instructions iOS « Ajouter à l’écran d’accueil ».

## Phase 4: Offline and Updates

- [X] T012 Afficher « Hors connexion » lorsque `navigator.onLine` devient faux.
- [X] T013 Ajouter l’invitation « Recharger » sur `VERSION_READY`.
- [X] T014 Garantir qu’aucune donnée métier n’est affichée depuis le cache.
- [X] T015 Ajouter les directives Caddy `no-store` pour le worker et son manifeste.

## Phase 5: Validation

- [ ] T016 Construire et tester : Chrome Android, iOS, Lighthouse, mobile, desktop.

## Dependencies

T001 à T008 bloquent T009 à T015. T016 vient après toutes les implémentations.