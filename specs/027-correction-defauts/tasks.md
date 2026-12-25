# Tasks: Correction de défauts d'usage et d'accessibilité

**Input**: Design documents from `/specs/027-correction-defauts/` : [plan.md](plan.md), [spec.md](spec.md),
[research.md](research.md), [quickstart.md](quickstart.md)

**Tests**: un test par scénario d'acceptation (constitution IX), écrit avant la correction et vu en échec.

## Phase 1: Setup

- [x] T001 Préparer une base E2E neuve distincte de la base de développement et relever l'échec actuel de `web/e2e/dashboard.spec.ts` et `web/e2e/sidebar.spec.ts` sur ordinateur

## Phase 2: Fondations

Aucune : les récits sont indépendants.

## Phase 3: US1 — Lire le site sans JavaScript (P1, MVP)

**Goal**: aucune ligne de code affichée, menu utilisable. **Independent Test**: `site.spec.ts`, bloc « sans JavaScript ».

- [x] T002 [US1] E2E sans JavaScript dans `web/e2e/site.spec.ts` : FR et AR, accueil, actualité ou page introuvable, Transparence et vérification sans code affiché ; liens visibles, d'au moins 44 px, qui mènent à leur section ; titre non recouvert, y compris après défilement ; pas de bouton de menu ; aucun défilement horizontal de 360 à 1920 px (scénarios 1 à 4 ; axe ne tourne pas sans JavaScript)
- [x] T003 [P] [US1] Test dans `web/projects/site/src/app/components/site-header/site-header.spec.ts` : avec JavaScript, menu fermé et bouton présents comme aujourd'hui (scénario 5)
- [x] T004 [US1] Retirer le `<noscript>` de `web/projects/site/src/index.html` et styliser l'en-tête avec `noscript:` dans `web/projects/site/src/app/components/site-header/site-header.ts` (R-01, R-02)

- [x] T024 [US1] Tests de FR-014 : `web/projects/site/src/app/shared/anchor-link.spec.ts` et `web/e2e/site.spec.ts` (aucun rechargement, langue gardée, « Aller au contenu ») (scénario 6)
- [x] T025 [US1] Directive `cjdAnchor` dans `web/projects/site/src/app/shared/anchor-link.ts`, utilisée par l'en-tête, l'accroche, le constat, « Nous soutenir », la transparence et le pied de page (R-09)

## Phase 4: US2 — Ne rien perdre par une touche Entrée réflexe (P1)

**Goal**: neuf confirmations ouvertes sur le bouton sans effet. **Independent Test**: les trois parcours de T008.

- [x] T005 [US2] Tests dans `web/projects/admin/src/app/shared/bo-confirm-dialog.spec.ts` : focus par défaut sur l'annulation, `initialFocus="confirm"`, ordre DOM de la feuille et de la boîte empilée
- [x] T006 [P] [US2] Tests du focus initial des neuf confirmations dans les `*.spec.ts` de `web/projects/admin/src/app/pages/{actions,board,members,messages,news}/` (scénarios 1 à 5)
- [x] T007 [P] [US2] Tests des trois confirmations de publication, toujours ouvertes sur « Publier quand même », dans les `*.spec.ts` de `web/projects/admin/src/app/pages/{actions,findings,home-page}/`
- [x] T008 [US2] E2E mobile et desktop dans `web/e2e/action-history.spec.ts`, `messages.spec.ts` et `news.spec.ts` : Entrée garde la saisie d'une action, garde un message, garde une actualité en ligne ; ordre de Tab égal à l'ordre à l'écran dans la suppression d'une action (scénarios 1, 2, 4, 6)
- [x] T009 [US2] Focus initial et ordre des boutons dans `web/projects/admin/src/app/shared/bo-confirm-dialog.ts` (R-03, R-04)
- [x] T010 [US2] `initialFocus="confirm"` dans `action-editor.html`, `findings.html` et `home-page.html` de `web/projects/admin/src/app/pages/`

## Phase 5: US3 — Historique au clavier et au lecteur d'écran (P2)

**Goal**: position gardée, phrases correctes. **Independent Test**: `action-history.spec.ts`.

- [x] T011 [P] [US3] Tests de la phrase datée (aujourd'hui, hier, autre date) dans `web/projects/admin/src/app/pages/actions/revision-summary.spec.ts` (scénarios 2 et 3)
- [x] T012 [P] [US3] Tests du focus après chargement (reste des versions ou non, page vide, échec) et du nom de « Restaurer » dans `web/projects/admin/src/app/pages/actions/action-history.spec.ts` (scénarios 1, 2, 4)
- [x] T013 [US3] `datedVersion` dans `web/projects/admin/src/app/pages/actions/revision-summary.ts` (R-06)
- [x] T014 [US3] Focus et nom de « Restaurer » dans `web/projects/admin/src/app/pages/actions/action-history.{ts,html}` (R-05)

## Phase 6: US4 — Compte depuis le menu réduit (P3)

**Goal**: nom conforme à WCAG 2.5.3. **Independent Test**: axe sur le menu réduit.

- [x] T015 [US4] Test du nom du lien (nom, « mon compte », initiales) dans `web/projects/admin/src/app/layout/bo-sidebar.spec.ts` (scénario 2)
- [x] T016 [US4] Nom du lien dans `web/projects/admin/src/app/layout/bo-sidebar.ts` (R-07) ; axe contrôlé par T018 (scénario 1)

## Phase 7: US5 — Contrôles automatiques fiables (P3)

**Goal**: deux parcours stables sur base neuve. **Independent Test**: trois passages de suite.

- [x] T017 [P] [US5] Attendre l'affichage du message avant de quitter la page dans `web/e2e/dashboard.spec.ts` (scénario 1)
- [x] T018 [P] [US5] Infobulle visée par `aria-hidden` et nom annoncé contrôlé dans `web/e2e/sidebar.spec.ts` (scénario 2)

- [x] T026 [P] [US5] Attendre le dictionnaire arabe dans le test de maintenance de `web/projects/site/src/app/pages/home/home.spec.ts` (scénario 4, R-10)
- [x] T027 [P] [US5] Créer une dépense validée dans `web/e2e/transparency.spec.ts` : ce parcours ne passait que sur une base déjà remplie (scénario 3, R-11)

## Phase 8: Finitions, revues et PR

- [x] T019 `npm run build && npm test` dans `web/`, garde-fous `.claude/hooks/tests/`
- [x] T020 Tous les parcours E2E sur base neuve, puis `dashboard`, `sidebar` et `transparency` trois fois (SC-005)
- [x] T021 Contrôle sans JavaScript sur la construction de production (CSS critique et CSP), Lighthouse mobile et desktop de l'accueil (SC-006)
- [x] T022 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl`, `verification-maquette` ; corriger les points bloquants
- [x] T023 Statut de `specs/027-correction-defauts/spec.md`, carte Trello et ouverture de la PR

## Dependencies & Execution Order

T001 d'abord. Les récits sont indépendants entre eux ; dans chacun, les tests passent avant le code. T018 ne réussit qu'après T016.
Phase 8 en dernier.

**En parallèle**: T003 avec T002 ; T006 avec T007 ; T011 avec T012 ; T017 avec T018.

## Implementation Strategy

MVP : US1 et US2 (P1). Puis US3, US4 et US5, chacune livrable seule. Une seule PR.
