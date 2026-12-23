# Tasks: Page introuvable (404) (SPEC 010.1)

**Input**: `specs/010.1-page-404/` — spec.md, plan.md, research.md, quickstart.md
**Tests**: obligatoires (un test par scénario ; Playwright mobile ET desktop).

## Phase 1: Setup

- [X] T001 Ajouter « Page introuvable → `notFound` » dans `docs/glossary.md`
- [X] T002 [P] Ajouter le jeton `line-strong` dans `web/projects/ui/src/styles/tokens.css` et `docs/design/jetons.md`

## Phase 2: User Story 1 — Ne pas laisser le visiteur sans issue (P2)

- [X] T003 [US1] Tests Vitest (FR, AR, liens, 404, noindex, logo, axe, résolveur) dans `web/projects/site/src/app/pages/not-found/not-found.spec.ts`
- [X] T004 [P] [US1] Bloc `notFound` dans `web/projects/site/src/i18n/fr.json` et `ar.json`
- [X] T005 [US1] Résolveur de langue dans `web/projects/site/src/app/pages/not-found/not-found.resolver.ts`
- [X] T006 [US1] Page des planches dans `web/projects/site/src/app/pages/not-found/not-found.ts`
- [X] T007 [US1] Résolveurs de la route `**` dans `app.routes.ts` ; `[settings]` passé par `pages/news/news-page.ts` et `transparency/transparency-page.ts`
- [X] T008 [US1] Scénarios 1 à 4 (mobile et desktop) dans `web/e2e/site.spec.ts`

## Phase 3: Polish

- [X] T009 `npm run build && npm test`, Playwright, vérification du code 404 sur le serveur de rendu construit, captures 390 et 1440 px

**Dépendances** : T001-T002, puis T003-T005, puis T006, T007, T008, T009.

## Couverture (analyse de cohérence)

FR-001 : T005-T008. FR-002 : T004, T006. FR-003 : T006, T008. FR-004 : T006, T007. FR-005 : T003, T006. FR-006 : T007.
SC-003, SC-004 : T008. Aucune exigence sans tâche, aucune tâche sans exigence.
