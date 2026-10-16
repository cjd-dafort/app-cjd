---

description: "Tâches de la SPEC 019 — Qualité multi-formats"
---

# Tasks: Qualité multi-formats

**Input**: documents de `/specs/019-qualite-multi-formats/` — plan.md, spec.md, research.md (R-xx), data-model.md, contracts/quality-gates.md, quickstart.md

**Prerequisites**: constitution v1.2.0 ; specs 001 à 004 et 016 livrées ; pile de développement joignable (PostgreSQL, Mailpit, API avec `CJD_COOKIE_SECURE=false`, `start:admin` 4300, `start:site` 4200). Les ports 5432/8080 étaient pris par d'autres projets lors de la 016 : les libérer ou fournir `E2E_PSQL`.

**Tests**: cette spec EST de l'outillage de test ; chaque tâche livre ou exécute un test. Pas de TDD supplémentaire.

**Organization**: tâches groupées par user story ; chaque story est vérifiable seule.

## Format: `[ID] [P?] [Story] Description`

- **[P]** : parallélisable (fichiers différents, aucune dépendance en cours)
- **[Story]** : US1 à US4 (voir spec.md)
- Tout dans `web/` (abrégé `web/e2e/`, `web/`) ; identifiants en anglais (ADR-0008) ; commentaires et messages en français
- Une largeur ou un format qui échoue avant la spec 017 est marqué `test.fixme('spec 017: …')`, jamais supprimé (R-07)

## Phase 1: Setup

- [X] T001 **(dépendance validée le 2026-10-10)** Ajouter `@lhci/cli` en `devDependencies` de `web/package.json` (justification : spec technique §13, `research.md` R-03) et les scripts `lighthouse` (mobile puis desktop) ; mettre à jour `web/package-lock.json`
- [X] T002 [P] Ajouter à `web/e2e/support.ts` les constantes `FORMATS` (mobile 390×844 tactile, desktop 1440×900), `WIDTHS` (360, 390, 768, 1024, 1440, 1920) et `SITE_URL` (`E2E_SITE_URL`, défaut http://localhost:4200)
- [X] T003 [P] Ajouter à `web/e2e/support.ts` le helper `expectNoHorizontalScroll(page, label)` : `document.documentElement.scrollWidth <= window.innerWidth`, message d'échec « écran @ largeur » (R-02)

## Phase 2: Foundational (bloquant)

- [X] T004 Modifier `web/playwright.config.ts` : projet `desktop` en 1440×900 ; projets `site-mobile` / `site-desktop` (viewports des formats, `baseURL` = `SITE_URL`, `testMatch: /site\.spec\.ts/`) ; projet `widths` (`testMatch: /widths\.spec\.ts/`) ; exclure `site.spec.ts` et `widths.spec.ts` des projets `mobile` et `desktop` ; rapport HTML conservé
- [X] T005 Créer `web/e2e/global-setup.ts` branché dans `playwright.config.ts` : interroge admin (4300), site (4200), API et Mailpit ; en cas d'absence, échoue avec la liste des commandes à lancer (FR-007, R-05)
- [X] T006 Exécuter la suite existante sur le projet `desktop` à 1440 px (`npx playwright test --project=desktop`) ; pour tout parcours cassé par le passage de 1280 à 1440, corriger le test lui-même s'il est en cause, sinon le marquer `test.fixme('spec 017: …')` (aucune modification du code applicatif dans cette spec)

**Checkpoint**: les parcours existants passent à 390 et 1440 px.

## Phase 3: User Story 1 — Tout parcours P1 dans les deux formats (P1)

**Goal**: chaque parcours P1 est exécuté et rapporté en mobile et en desktop, y compris la navigation de la 016.

**Independent Test**: `cd web && npm run e2e` → rapport par projet `mobile` et `desktop`, parcours de navigation verts.

- [X] T007 [US1] Exécuter réellement `web/e2e/navigation.spec.ts` (T032 de la spec 016) sur les deux projets ; corriger le test ou signaler l'écart de code constaté
- [X] T008 [US1] Ajouter à `web/e2e/navigation.spec.ts` le cas « Aller au contenu » (lien d'évitement : focus puis activation déplace le focus sur la zone principale)
- [X] T009 [US1] Ajouter à `web/e2e/navigation.spec.ts` le cas de la pastille « N à compléter » sur « Paramètres du site » (mobile « Plus » et menu latéral)
- [X] T010 [US1] Compléter `web/e2e/navigation.spec.ts` : bascule descendante 1440 → 1023 px sans perte de page ni de saisie, et affichage à 1440 px (menu de 264 px visible, barre d'onglets absente)
- [X] T011 [US1] Vérifier que `hero.spec.ts`, `invitation.spec.ts`, `magic-link.spec.ts`, `media.spec.ts` et `settings.spec.ts` s'exécutent dans les deux projets sans `test.skip` par format ; documenter dans un commentaire d'en-tête tout parcours volontairement limité à un format
- [X] T012 [US1] Mettre à jour `specs/016-coque-backoffice/tasks.md` : T032 passe de `[~]` à `[X]` avec la date d'exécution réelle, et `checklists/revues.md` (ligne des cas non couverts)

**Checkpoint**: US1 vérifiable seule.

## Phase 4: User Story 2 — Aucun défilement horizontal (P1)

**Goal**: aucun écran livré ne défile horizontalement de 360 à 1920 px, en FR et en AR.

**Independent Test**: `npx playwright test widths` → 0 débordement, ou message « écran @ largeur ».

- [X] T013 [US2] Créer `web/e2e/widths.spec.ts` : pour chaque largeur de `WIDTHS`, balayer les écrans du backoffice dérivés de `admin/src/app/layout/navigation.ts` pour le rôle administrateur, plus `/admin/connexion`, avec un compte **Administrateur** de test connecté via les helpers de `support.ts` (vue la plus large ; les autres rôles s'ajouteront à la livraison de leurs écrans) (data-model : règle des écrans balayés)
- [X] T014 [P] [US2] Ajouter au même fichier le balayage de `/fr` et `/ar` du site public (`SITE_URL`) aux six largeurs
- [X] T015 [US2] Exécuter `widths`, marquer `test.fixme('spec 017: …')` chaque écran sans mise en page desktop qui échoue (écran + largeur dans le titre) et lister les échecs dans `specs/019-qualite-multi-formats/checklists/revues.md`

**Checkpoint**: US2 vérifiable seule ; la liste des `fixme` alimente la spec 017.

## Phase 5: User Story 3 — Site public de bout en bout (P1)

**Goal**: `/fr` et `/ar` testés en mobile et desktop.

**Independent Test**: `npx playwright test site` → accroche, photo, boutons visibles sans défilement, `dir` correct, axe sans violation.

- [X] T016 [US3] Créer `web/e2e/site.spec.ts` : sur `/fr`, accroche, photo et deux boutons visibles sans défilement dans les projets `site-mobile` et `site-desktop` ; sur `/ar`, `dir="rtl"`, `lang="ar"` et contenu arabe ou repère `[À CONFIRMER]` (aucune donnée inventée)
- [X] T017 [US3] Ajouter à `web/e2e/site.spec.ts` le contrôle axe (`verifyAccessibility` de `support.ts`) sur `/fr` et `/ar` dans les deux formats

**Checkpoint**: US3 vérifiable seule.

## Phase 6: User Story 4 — Lighthouse deux profils (P1)

**Goal**: mesures reproductibles avec seuils, rapports conservés.

**Independent Test**: `npm run build && npm run lighthouse` → rapports mobile et desktop, sortie ≠ 0 si seuil non tenu.

- [X] T018 [P] [US4] Créer `web/lighthouserc.mobile.json` : profil « mobile 4G lente », `startServerCommand` = `npm run serve:ssr:site` (après `npm run build`, API publique joignable) avec attente du port 4200, URLs `/fr`, `/ar` et `/admin/connexion` (servie par `start:admin` ou le build admin), 3 exécutions (médiane), assertions de `contracts/quality-gates.md` (LCP ≤ 2500 ms, `total-byte-weight` ≤ 1 048 576, accessibilité ≥ 0,95 ; perf ≥ 0,9 et SEO ≥ 0,95 sur le site) **Écart assumé** : `/admin/connexion` non mesuré (aucun serveur statique du backoffice avant la spec 012) ; mesuré seulement `/fr` et `/ar`.
- [X] T019 [P] [US4] Créer `web/lighthouserc.desktop.json` : préréglage `desktop`, mêmes URLs, mêmes seuils
- [X] T020 [US4] Exécuter `npm run lighthouse`, consigner les valeurs mesurées dans `research.md` (section « Mesures de référence ») ; remplacer la note « Lighthouse à rejouer » de `specs/004-page-accueil/tasks.md` (T066) et `checklists/revues.md` par ces mesures

**Checkpoint**: US4 vérifiable seule.

## Phase 7: Polish & transverse

- [X] T021 Ajouter à `.github/workflows/ci.yml` un job `e2e` (services PostgreSQL et Mailpit, API en tâche de fond, `start:admin` et `start:site`, `npx playwright install --with-deps chromium`, `npm run e2e`) avec rapport Playwright en artefact (FR-006, R-06) **Non exécuté en CI à ce jour** : à valider à la première pull request.
- [X] T022 Ajouter à `.github/workflows/ci.yml` un job `lighthouse` (PostgreSQL + API pour l'API publique, build du site et du backoffice, `npm run lighthouse`) avec les rapports en artefact **Non exécuté en CI à ce jour** : à valider à la première pull request.
- [X] T023 [P] Mettre à jour `web/README.md` : commande unique, formats, largeurs balayées, variables `E2E_*`, cas des ports occupés (FR-008)
- [X] T024 [P] Mettre à jour `web/CLAUDE.md` (commandes `npm run e2e`, `npm run lighthouse`) et la ligne « II » du Constitution Check de `specs/019-qualite-multi-formats/plan.md` si l'écart est résolu
- [X] T025 Dérouler `quickstart.md` de bout en bout ; vérifier FR-007 (arrêter l'API, constater le message de `global-setup`) ; relever la durée de `npm run e2e` et la confronter à SC-004 (< 15 min en CI) ; `cd web && npm run build && npm test` verts
- [X] T026 Lancer `revue-spec` et `revue-a11y-rtl` sur le diff, consigner dans `specs/019-qualite-multi-formats/checklists/revues.md`

## Dépendances

- Phase 1 → Phase 2 → US1…US4. T006 précède toute exécution de parcours.
- US1, US2, US3 et US4 sont indépendantes entre elles après la Phase 2 ; US2 (T013) réutilise T003 et le compte de test.
- T020 dépend de T018 et T019 ; T021 et T022 dépendent de US1 à US4 (commandes stables).

## Parallèle

- T002 ‖ T003 ; T018 ‖ T019 ; T013 puis T014 (même fichier, enchaîner) ; T023 ‖ T024.
- Après la Phase 2 : US3 et US4 peuvent avancer en parallèle d'US1/US2.

## Stratégie

MVP = Phases 1 et 2 + US1 (la 016 enfin vérifiée en deux formats), puis US2 (filet de sécurité de la 017), US3, US4, Polish. Les `fixme` d'US2 deviennent le cahier des charges de la spec 017.
