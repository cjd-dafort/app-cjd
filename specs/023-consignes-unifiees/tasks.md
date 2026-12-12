# Tasks: Consignes Claude unifiées

**Input**: `specs/023-consignes-unifiees/` (plan.md, spec.md, research.md, data-model.md, contracts/)

**Tests**: demandés par la spec (FR-014) — `node --test .claude/hooks/tests/`.

## Phase 1: Setup

- [x] T001 Créer les dossiers `.claude/hooks/regles/`, `.claude/hooks/tests/` et `.claude/rules/`
- [x] T002 Écrire l'utilitaire de test `.claude/hooks/tests/helpers.mjs` : lance `node .claude/hooks/garde-fichiers.mjs` en sous-processus avec un JSON d'entrée (`tool_name`, `tool_input`) et `CLAUDE_PROJECT_DIR` pointant vers un dépôt temporaire ; renvoie `{ code, stdout, stderr }`

## Phase 2: Foundational

- [x] T003 Réécrire `.claude/hooks/garde-fichiers.mjs` en dispatcher (contracts/hook-protocol.md) : lecture stdin, extraction des textes nouveaux (`content` | `new_string` | `edits[].new_string`, research R3), chargement des modules `regles/*.mjs` (`applies(path)`, `check(ctx)`), refus = code 2 + message « règle <id> (.claude/rules/<fichier>.md) / Motif / Correction », avertissement = stdout JSON `hookSpecificOutput.additionalContext`, toute exception = code 0 + stderr « erreur interne, écriture autorisée » (FR-015)
- [x] T004 [P] Extraire les règles existantes en modules `.claude/hooks/regles/secrets.mjs` (`.env*` sauf `.env.example`, `*.pem|key|p12|jks`) et `.claude/hooks/regles/flyway-migration.mjs` (migration `V*.sql` suivie par git), comportement identique
- [x] T005 [P] Tests de non-régression des deux règles existantes et de la panne (entrée JSON illisible → code 0) dans `.claude/hooks/tests/existing.test.mjs`

**Checkpoint**: `node --test .claude/hooks/tests/` vert ; comportement inchangé.

## Phase 3: User Story 1 — Règles mécaniques bloquantes (P1) 🎯 MVP

**Independent Test**: pour chaque règle, une écriture fautive refusée avec le bon message, une conforme acceptée.

- [x] T006 [P] [US1] Tests `.claude/hooks/tests/rtl.test.mjs` : `ml-4`, `lg:pr-2`, `text-right`, `margin-left:` refusés (message propose `ms-4`…) ; `ms-4`, « left » dans un texte/une clé/une URL, `float: left`, fichiers hors `web/projects/**` acceptés
- [x] T007 [P] [US1] Implémenter `.claude/hooks/regles/rtl.mjs` (research R4), portée `web/projects/**/*.{html,ts,css,scss}` hors `*.spec.ts`, `ruleFile: bilingue-rtl.md`, correction calculée (`ml→ms`, `mr→me`, `pl→ps`, `pr→pe`, `left→start`, `right→end`, `text-left→text-start`)
- [x] T008 [P] [US1] Tests `.claude/hooks/tests/hex-color.test.mjs` : `#1a2b3c`, `rgb(`, `bg-[#fff]` refusés ; `href="#main"`, `tokens.css`, bloc `@theme` de `styles.css`, `*.svg`, `web/maintenance/**`, `*.spec.ts`, `web/e2e/**` acceptés
- [x] T009 [P] [US1] Implémenter `.claude/hooks/regles/hex-color.mjs` (research R5), `ruleFile: maquette-design.md`, correction « utiliser un jeton de `ui/src/styles/tokens.css` (ou l'y ajouter avec `docs/design/jetons.md`) »
- [x] T010 [P] [US1] Tests `.claude/hooks/tests/i18n-keys.test.mjs` : clé ajoutée à `fr.json` seule → code 0 + avertissement ; `ar.json` laissant une divergence → refus listant les clés ; ajout cohérent → accepté ; JSON invalide → accepté ; comparaison des clés seules (valeur vide acceptée)
- [x] T011 [P] [US1] Implémenter `.claude/hooks/regles/i18n-keys.mjs` (research R6) : reconstitution du contenu final (fichier actuel + remplacements Edit/MultiEdit, ou `content`), aplatissement des clés, comparaison avec l'autre dictionnaire sur disque, `ruleFile: bilingue-rtl.md`
- [x] T012 [P] [US1] Tests `.claude/hooks/tests/ssr-globals.test.mjs` : `window.` dans `site/**/*.ts` sans `isPlatformBrowser`/`afterNextRender` → avertissement ; avec garde → rien ; `admin/**` → rien
- [x] T013 [P] [US1] Implémenter `.claude/hooks/regles/ssr-globals.mjs` (research R7), avertissement seulement, `ruleFile: front.md`
- [x] T014 [US1] Vérifier que `infra/.env` est refusé en écriture par `secrets.mjs` (cas ajouté à `.claude/hooks/tests/existing.test.mjs`) avec `ruleFile: infra-securite.md`
- [x] T015 [US1] Test de performance dans `.claude/hooks/tests/perf.test.mjs` : une écriture `.html` de 500 lignes contrôlée en < 500 ms (SC-006)
- [x] T016 [US1] Ajouter l'étape « Garde-fous Claude (node --test .claude/hooks/tests/) » au fichier `.github/workflows/ci.yml`
- [x] T017 [US1] Script de balayage `node .claude/hooks/garde-fichiers.mjs --scan` (mêmes modules sur `git ls-files`) ; créer `specs/023-consignes-unifiees/traceability.md` avec sa section « Écarts » et y consigner les écarts existants (FR-018)

**Checkpoint**: 6 règles bloquantes + 2 avertissements, tests verts (SC-003, SC-004).

## Phase 4: User Story 2 — Un seul point d'entrée (P2)

**Independent Test**: `git ls-files '*CLAUDE.md'` → un seul ; traçabilité complète.

- [x] T018 [US2] Compléter `specs/023-consignes-unifiees/traceability.md` (créé en T017) : chaque règle de `CLAUDE.md`, `api/CLAUDE.md`, `web/CLAUDE.md`, `infra/CLAUDE.md` → emplacement unique (fichier de règles + section, `hook : id`, ou « supprimée, doublon de … ») (FR-004)
- [x] T019 [US2] Réécrire `CLAUDE.md` racine (≤ 100 lignes) : présentation, sources de vérité, déroulé Spec Kit et Trello, commandes, autonomie et confirmations, index des 8 fichiers de `.claude/rules/` avec une phrase chacun (FR-002)
- [x] T020 [US2] Supprimer `api/CLAUDE.md`, `web/CLAUDE.md`, `infra/CLAUDE.md` après T018 et la phase 5 (FR-003)
- [x] T021 [P] [US2] Mettre à jour les références : `.claude/agents/revue-a11y-rtl.md`, `.claude/agents/revue-spec.md`, `.claude/agents/revue-securite.md`, `web/README.md`, `docs/demarrage.md`, `README.md` (FR-005)
- [x] T022 [US2] **Soumis à confirmation du développeur** : modifier la ligne « Guide d'exécution » de `.specify/memory/constitution.md` (l. 98) → « `CLAUDE.md` (racine) et `.claude/rules/` » ; ne pas faire sans accord explicite

## Phase 5: User Story 3 — Règles rangées par thème (P3)

**Independent Test**: édition d'un fichier `api/` puis `web/` dans une session neuve ; `/memory` montre les bons fichiers.

- [x] T023 [P] [US3] `.claude/rules/conventions.md` (sans `paths`) : langue du code (ADR-0008, glossaire), commits, nommage des tests, dépendances, rien d'inventé
- [x] T024 [P] [US3] `.claude/rules/qualite-revues.md` (sans `paths`) : mobile/desktop à égalité, un test par scénario, définition de « fini », revues avant PR
- [x] T025 [P] [US3] `.claude/rules/bilingue-rtl.md` (`web/**`, `api/**`) : FR/AR, `*_fr`/`*_ar`, dictionnaires `(hook : i18n-keys)`, RTL `(hook : rtl)`
- [x] T026 [P] [US3] `.claude/rules/maquette-design.md` (`web/**`, `docs/design/**`) : artifact fait foi, jetons `(hook : hex-color)`, composants réutilisables, étapes d'intégration
- [x] T027 [P] [US3] `.claude/rules/api.md` (`api/**`) : contenu Architecture/Conventions/Tests de l'ancien `api/CLAUDE.md`
- [x] T028 [P] [US3] `.claude/rules/base-de-donnees.md` (`api/src/main/resources/db/**`, `api/**/domain/**`, `api/**/infra/**`) : Flyway `(hook : flyway-migration)`, compatibilité N-1, transaction unique, UUID v7
- [x] T029 [P] [US3] `.claude/rules/front.md` (`web/**`) : projets, Angular, SSR `(avertissement : ssr-globals)`, formulaires, a11y, budget, commandes
- [x] T030 [P] [US3] `.claude/rules/infra-securite.md` (`infra/**`, `.github/**`, `scripts/**`, `**/.env*`) : secrets `(hook : secrets)`, exploitation 012, actions soumises à confirmation avec leur mécanisme (`ask`/`deny` de `.claude/settings.json`) (FR-016)
- [x] T031 [US3] Vérifier l'unicité (FR-008) : aucune règle en double entre les 8 fichiers et `CLAUDE.md` (relecture guidée par `traceability.md`)

## Phase 6: Polish

- [x] T032 Exécuter `specs/023-consignes-unifiees/quickstart.md` (étapes 1 à 7)
- [ ] T033 `./mvnw verify` et `cd web && npm run build && npm test` inchangés (SC-007, FR-017)
- [x] T034 Revues `revue-spec`, `revue-securite` et `revue-a11y-rtl` sur le diff ; corriger ; PR

## Dependencies

- Phase 2 bloque US1. US3 (fichiers de règles) doit précéder T020 (suppression) ; T018 avant T019/T020.
- Ordre conseillé : Setup → Foundational → US1 → US3 → US2 → Polish (US2 supprime les anciens fichiers en dernier).

## Parallel

- US1 : T006–T013 par paires test/règle, quatre paires en parallèle.
- US3 : T023–T030 tous en parallèle.

## Implementation Strategy

MVP = Phases 1–3 (garde-fous) : valeur immédiate, sans toucher aux consignes. Puis US3 + US2 en un lot (migration des consignes), enfin Polish.

## Phase 7: Convergence

- [x] T035 Consigner dans `specs/023-consignes-unifiees/spec.md` (Edge Cases) l'exemption des variantes `ltr:`/`rtl:` et l'extension des motifs RTL (`!`, coins, `float`, `scroll-m*`) ajoutées après revue, déjà décrites dans `.claude/rules/bilingue-rtl.md` per FR-010 (unrequested)
