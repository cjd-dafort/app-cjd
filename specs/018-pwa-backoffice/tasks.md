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

- [X] T016 Construire et tester : Chrome Android, iOS, Lighthouse, mobile, desktop.
  - Fait le 2026-12-10 sur le build de production servi sous `/admin/` : Chrome (profils Pixel 7 et 1440 px) ne remonte aucune erreur d'installabilité ni de manifeste ; service worker actif sur `/admin/`, coque en cache (31 fichiers), aucune réponse `/api` ou `/media` en cache ; serveur coupé : la coque s'ouvre depuis le cache avec « Hors connexion » (390 et 1440 px, sans défilement horizontal) ; nouvelle version : « Recharger » apparaît et active la version.
  - Corrigé pendant le test : préfixe `/admin/` retiré des chemins de `ngsw-config.json` (avec ce préfixe, aucun fichier n'était mis en cache : Angular ajoute lui-même le `baseHref`) ; bannières « Hors connexion » et « Recharger » déplacées à la racine (`bo-pwa-status`) pour couvrir l'écran de connexion ; `role="status"` retiré des `<aside>` (axe : `aria-allowed-role`).
  - Corrigé après les revues (`revue-spec`, `revue-securite`, `revue-a11y-rtl`) : bannières dans le flux et non collantes (WCAG 2.4.11) ; région `role="status"` toujours présente, « Recharger » hors de la région (WCAG 4.1.3) ; « Aller au contenu » de nouveau premier arrêt clavier de la coque, au-dessus des bannières ; « Installer » et l'aide iOS en `<aside>` nommés dans la colonne de contenu ; focus sur le contenu après une installation ; aide iOS refermable (mémorisée sur l'appareil), libellé « Partager », iPad récent détecté ; `navigationUrls` : exclusion des liens vers un fichier (`!/**/*.*`) rétablie ; `SwUpdate.unrecoverable` recharge la page, `checkForUpdate()` au retour du réseau. Tests : `pwa-config.spec.ts` (scénario 1, SC-002), `e2e/pwa.spec.ts` (mobile et desktop, non lancé sur le poste : lancement de la pile Docker refusé, exécuté par la CI).
  - Lighthouse `/admin/login` : desktop perf 99, accessibilité 100, LCP 0,9 s ; mobile 4G lente perf 80, accessibilité 100, LCP 4,5 s (4,0 s sur `main` : dépassement de 2,5 s antérieur à la SPEC 018, écart de +0,4 s non expliqué, FCP amélioré de 0,7 s). [À CONFIRMER] : performance mobile du backoffice à traiter à part.
  - [À CONFIRMER] Essai sur appareils réels (Chrome Android : « Installer » ; iPhone Safari : « Ajouter à l'écran d'accueil ») : non faisable depuis le poste de développement.

## Dependencies

T001 à T008 bloquent T009 à T015. T016 vient après toutes les implémentations.