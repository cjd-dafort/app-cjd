# Tasks: Page « Site en maintenance » (008.2)

## Phase 1 — Page statique (US1)

- [X] T001 [US1] `web/e2e/maintenance.spec.ts` : planches, FR/AR, bouton WhatsApp ou `[À CONFIRMER]`, axe, 360–1920 px, aucune requête externe (FR-002 à FR-004)
- [X] T002 [US1] `fr.json` / `ar.json` : textes des planches (`maintenance.title`, `message`, `whatsapp`) ; retrait de `text` et `retry`
- [X] T003 [US1] `web/maintenance/index.template.html`, `logo.png`, `web/scripts/build-maintenance.mjs` : mise aux planches, numéro lu à `CJD_SETTINGS_URL`
- [ ] T004 [US1] **Bloquée, non approuvée** : `CJD_SETTINGS_URL` dans `web/Dockerfile`, `.github/workflows/release.yml` et `docs/runbooks/mise-en-production.md` (spec, « Points ouverts »)

## Phase 2 — API indisponible (US1, scénario 1)

- [X] T005 [US1] `components/maintenance/` (+ spec), `home.spec.ts` et `app.routes.ts` (+ spec) : même contenu bilingue, 503 et `Retry-After`
- [X] T006 [US1] `infra/routes.caddy` : le 503 du site sert la page statique ; `infra/tests/maintenance-page.sh` : cas « API arrêtée » ; `specs/012-*/contracts/http-surface.md` à jour

## Phase 3 — Contrôles

- [X] T007 `npm run build && npm test`, Playwright mobile + desktop, Lighthouse maintenance, Caddy réel
- [ ] T008 Exécuter `infra/tests/maintenance-page.sh` sur la pile de test (le script modifié n'a pas encore été lancé)
