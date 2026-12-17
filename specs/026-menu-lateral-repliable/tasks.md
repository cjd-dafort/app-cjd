# Tasks: Menu latéral repliable

**Input**: `specs/026-menu-lateral-repliable/` (spec.md, plan.md)

**Tests**: un test par scénario d'acceptation (Vitest pour le composant, JUnit pour l'API, Playwright desktop et mobile).

## Phase 1: Fondations

- [ ] T001 [P] API : `CountersController` renvoie `pendingExpenses` (ADMIN seulement, via `CashTodoApi`) ; tests
  `CountersTests` : administrateur avec 2 dépenses en attente → 2 ; éditeur et trésorier → champ absent ; 401 (FR-003)
- [ ] T002 [P] `UiIcon` : icônes `file`, `wallet`, `sidebar` (+ test de l'icône)
- [ ] T003 `MessagesCounter` : signal `pendingExpenses` lu dans la même réponse ; suivi aussi pour l'administrateur
  seul (inchangé) ; test
- [ ] T004 `navigation.ts` : `id` et `icon` de chaque menu principal (`content`, `exchanges`, `finance`, `settings`) ;
  `NavigationService` : pastille `cash` = dépenses à valider (administrateur), `total` numérique par menu, `groupOf(url)`
  (R-03, R-04) ; tests
- [ ] T005 `SidebarState` : `collapsed` lu / écrit dans `localStorage` (`cjd-bo-sidebar-collapsed`), stockage
  indisponible → déplié ; tests (FR-006)

## Phase 2: User Story 1 — Accordéon (P1)

- [ ] T006 [US1] Tests `bo-sidebar.spec.ts` (rouges d'abord) : menu de la page ouvert au départ ; clic sur un autre →
  un seul ouvert ; tableau de bord → aucun ouvert ; total sur un menu fermé, pas sur un menu ouvert ; « N à
  compléter » hors total ; `aria-expanded` / `aria-controls` ; nom accessible avec total ; sous-menus sans icône
- [ ] T007 [US1] `bo-sidebar` : en-têtes de menus en boutons, panneau des entrées, chevron, total ; navigation qui
  rouvre le menu de la page (R-02)

## Phase 3: User Story 2 — Mode réduit (P1)

- [ ] T008 [US2] Tests : bascule (libellé « Réduire » / « Déplier le menu », `aria-expanded`), largeur 72 px, état
  gardé, infobulles (nom au survol et au focus), pastille sur l'icône, panneau flottant (ouverture, page mise en
  valeur, Échap rend le focus, clic dehors, navigation), pied réduit (mot de passe, voir le site, déconnexion), axe dans
  les deux états
- [ ] T009 [US2] `bo-sidebar` : mode réduit, infobulles, panneau flottant ; `bo-shell` : colonne 264 / 72 px
- [ ] T010 [US2] `prefers-reduced-motion` (`motion-safe:`) et propriétés logiques (RTL)

## Phase 4: Finitions

- [ ] T011 [P] E2E `web/e2e/sidebar.spec.ts` (projet desktop) : caisse → « Finances » ouvert ; réduire, changer de
  page, recharger → toujours réduit ; panneau flottant ; aucun défilement horizontal 1024–1920 ; mobile : barre
  d'onglets inchangée
- [ ] T012 Mettre à jour `docs/glossary.md` (menu principal, menu réduit, panneau flottant, compteurs) et la note de
  la SPEC 016 (US2 remplacée)
- [ ] T013 `./mvnw verify`, `npm run build && npm test` ; revues `revue-spec`, `revue-securite`, `revue-a11y-rtl`

## Dependencies

T001 → T003 → T004 → T006/T007 → T008/T009. T002 et T005 en parallèle de T001.
