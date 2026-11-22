# Tasks: Backoffice installable (PWA)

**Input**: `specs/018-pwa-backoffice/` (spec.md, plan.md)

**Tests** : requis. Écrire chaque test avant son implémentation et le voir échouer.

## Format : `[ID] [P?] [Story] Description`

- **[P]** : parallélisable
- **[Story]** : US1

---

## Phase 1 : Setup

- [ ] T001 Ajouter `@angular/service-worker` (version figée, MIT) dans `web/package.json` et justifier dans `plan.md` et le message de commit
- [ ] T002 [P] Générer les icônes 192, 512 et maskable à partir du logo (SPEC 002) dans `web/projects/admin/public/icons/`

## Phase 2 : Fondations

- [ ] T003 Créer `web/projects/admin/public/manifest.webmanifest` (nom, couleurs `#0A2A5E` et `#F5B400`, `start_url` et `scope` `/admin/`, icônes)
- [ ] T004 Ajouter `theme-color` et le lien vers le manifeste dans `web/projects/admin/src/index.html`
- [ ] T005 Créer `web/projects/admin/ngsw-config.json` : coque statique uniquement, exclusion explicite de `/api/**` et `/media/**`

## Phase 3 : US1 — Installer le backoffice (P1)

### Tests US1 (écrire d'abord)

- [ ] T006 [P] [US1] Test de la configuration du cache : aucune route `/api/**`, `/media/**` ou justificatif dans `ngsw-config.json` (FR-002, SC-003)
- [ ] T007 [P] [US1] Test E2E `web/e2e/pwa-install.spec.ts` : manifeste valide, icônes présentes, service worker actif (format mobile et desktop)
- [ ] T008 [P] [US1] Test E2E hors connexion : la coque et « Hors connexion » s'affichent, aucune donnée métier (FR-004)
- [ ] T009 [P] [US1] Test unitaire de l'invite de mise à jour (FR-003)

### Implémentation US1

- [ ] T010 [US1] Enregistrer le service worker via `provideServiceWorker` dans `web/projects/admin/src/app/app.config.ts`
- [ ] T011 [US1] Invite « Une nouvelle version est disponible — Recharger » (FR-003), libellés dans `web/projects/admin/src/i18n/*.json`
- [ ] T012 [US1] Page « Hors connexion » bilingue FR et AR dans la coque (FR-004)
- [ ] T013 [US1] Caddy : servir `manifest.webmanifest` et `ngsw-worker.js` sans cache long dans `infra/Caddyfile`
- [ ] T014 [US1] Lighthouse CI : contrôle « installable » réussi sur `/admin/` (SC-001)

---

## Phase N : Polish

- [ ] T015 Vérifier l'absence de régression NFR-01 à NFR-03 (SC-002)
- [ ] T016 Lancer `revue-a11y-rtl` et `revue-securite` sur le diff
