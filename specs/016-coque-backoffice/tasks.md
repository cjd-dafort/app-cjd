---

description: "Tâches de la SPEC 016 — Coque du backoffice"
---

# Tasks: Coque du backoffice

**Input**: documents de `/specs/016-coque-backoffice/` — plan.md, spec.md, research.md (R-xx), data-model.md, quickstart.md

**Prerequisites**: constitution v1.1.0 ; SPEC 001 livrée (`SessionService`, rôles `ADMIN` / `EDITOR`, `roleGuard`), SPEC 002 livrée (`SettingsService.fieldsToComplete`), SPEC 004 livrée (écran « Page d'accueil »). Aucun changement d'API ni de base.

**Tests**: INCLUS — constitution, principe IX. Écrire chaque test avant son implémentation et vérifier qu'il échoue. Chaque composant de `ui` a un test unitaire et un test axe.

**Organization**: tâches groupées par user story ; chaque story est testable seule (voir « Dépendances »).

## Format: `[ID] [P?] [Story] Description`

- **[P]** : parallélisable (fichiers différents, aucune dépendance en cours)
- **[Story]** : US1 à US5 (voir spec.md)
- Front admin : `web/projects/admin/src/app/` (abrégé `admin/`) ; bibliothèque partagée : `web/projects/ui/src/lib/` (abrégé `ui/`)
- Identifiants en anglais (ADR-0008, `docs/glossary.md`) ; commentaires et messages en français
- **Avant tout composant visuel** : relire la planche correspondante sur l'artifact distant (https://claude.ai/artifact/YFL9PSt9dtQCKgJ1QmHkz4) avec l'outil Artifact ; `docs/design/` seulement en secours

## Phase 1: Setup

- [X] T001 Relire sur l'artifact distant les planches `BoSidebar`, `BoTabbar`, `BO-Mobile-Plus`, `BO-PC-Accueil`, `BO-Mobile-Accueil` ; noter dans `research.md` la version lue et tout écart nouveau (R-06)
- [X] T002 [P] Ajouter à `web/projects/ui/src/styles/tokens.css` les jetons du menu sombre : `--color-navy-text: #c9d6ec`, `--color-navy-muted: #8fa6cc`, `--color-line-soft: #efece3`, `--color-blue-soft: #eaf1fb` (le rouge de la pastille de messages réutilise `--color-error`) et les documenter dans `docs/design/jetons.md` (contraste ≥ 4,5:1 de `navy-text` et `navy-muted` sur `navy` noté)
- [X] T003 [P] Ajouter les termes `Shell`, `Sidebar`, `TabBar`, `More`, `Badge`, `Avatar` à `docs/glossary.md` s'ils manquent

---

## Phase 2: Foundational (bloque toutes les stories)

**Purpose**: composants `ui` réutilisables et définition unique de la navigation

### Tests (écrire d'abord, vérifier qu'ils échouent)

- [X] T004 [P] Test `ui/icon/icon.spec.ts` : chaque nom du dictionnaire rend un `<svg aria-hidden="true">` ; un nom inconnu ne rend rien ; `currentColor` ; chevron retourné quand `dir="rtl"`
- [X] T005 [P] Test `ui/badge/badge.spec.ts` : variantes `count` (sur navy / sur blanc) et `status` (warning, success, neutral) ; le texte est rendu ; test axe
- [X] T006 [P] Test `ui/avatar/avatar.spec.ts` : initiales, tailles 32 / 36 / 44, `role="img"` avec `aria-label` du nom ; test axe
- [X] T007 [P] Test `admin/layout/navigation.service.spec.ts` : (a) ADMIN voit toutes les entrées livrées ; (b) EDITOR ne voit ni `settings` ni `users` ni `home-page` ; (c) une entrée non livrée n'apparaît jamais ; (d) onglets : `dashboard` + `more` au plus 5 ; (e) pastille de `settings` = « N à compléter » quand `fieldsToComplete` > 0, absente sinon ou si `null` ; (f) chaque entrée `delivered` a une route déclarée dans `app.routes.ts`

### Implémentation

- [X] T008 [P] Créer `ui/icon/icon.ts` (`ui-icon`, `@Component` standalone, `OnPush`) avec le dictionnaire de tracés repris des planches (home, book, news, mail, more, cash, member-check, chart, settings, user, users, building, eye, logout, plus, chevron, search) ; exporter dans `ui/src/public-api.ts`
- [X] T009 [P] Créer `ui/badge/badge.ts` (`ui-badge`) ; classes par jetons uniquement ; exporter
- [X] T010 [P] Créer `ui/avatar/avatar.ts` (`ui-avatar`) ; exporter
- [X] T011 Créer `admin/layout/navigation.ts` : types `NavItem` / `NavGroup` (data-model.md) et `NAV_GROUPS` avec les entrées `dashboard` (route `/`), `home-page` (`/home-page`, ADMIN), `settings` (`/settings`, ADMIN), `users` (`/settings/users`, ADMIN) marquées `delivered`, et les entrées des specs à venir (`findings`, `actions`, `news`, `board`, `partners`, `messages`, `cash`, `dues`, `reports`) non livrées
- [X] T012 Créer `admin/layout/navigation.service.ts` : `sidebarGroups()`, `tabs()`, `moreGroups()`, `badge(id)` dérivés de `NAV_GROUPS`, du rôle de `SessionService` et de `SettingsService.fieldsToComplete` (déclenche `summary()` pour un ADMIN)

**Checkpoint**: T004 à T007 passent ; `npm test` vert pour `ui` et `admin`.

---

## Phase 3: User Story 1 — Naviguer au téléphone (P1)

**Goal**: barre d'onglets et écran « Plus ».
**Independent Test**: à 390 px, Accueil → Plus → Paramètres du site en deux touchers.

- [X] T013 [P] [US1] Test `admin/layout/bo-tab-bar.spec.ts` : régions `nav` nommée « Navigation du backoffice » ; onglets issus de `tabs()` ; `aria-current="page"` sur la page courante ; zones ≥ 44 px (classe `min-h-11`) ; pastille de messages absente tant que l'écran n'est pas livré
- [X] T014 [P] [US1] Test `admin/pages/more/more.spec.ts` : carte (initiales, nom, rôle) ; groupes issus de `moreGroups()` ; « Voir le site » et « Se déconnecter » présents ; pastille « N à compléter » sur `settings` ; aucune entrée non livrée
- [X] T015 [US1] Créer `admin/layout/bo-tab-bar.ts` (`bo-tab-bar`, `lg:hidden`, `fixed inset-x-0 bottom-0`, `pb-[env(safe-area-inset-bottom)]`) d'après la planche `BoTabbar` ; utilise `ui-icon` et `ui-badge`
- [X] T016 [US1] Créer `admin/pages/more/more.ts` d'après la planche `BO-Mobile-Plus` ; route `more` ; au-delà de 1024 px, redirection vers `/` (R-09)
- [X] T017 [US1] Créer `admin/layout/bo-shell.ts` (parent de route : lien d'évitement, `bo-sidebar`, `bo-tab-bar`, `<main id="content" tabindex="-1" class="pb-24 lg:pb-0">`, `<router-outlet />`) ; variable CSS `--tabbar-h` pour les barres collantes (SPEC 002)
- [X] T018 [US1] Modifier `admin/app.routes.ts` : routes protégées en enfants de `bo-shell`, `login` et `login/link/:token` hors coque, route `more` ; modifier `admin/app.ts` : ne garder que `<router-outlet />` ; mettre à jour `admin/app.spec.ts`
- [X] T019 [US1] Retirer la liste de liens provisoire de `admin/pages/home/home.ts` (garder le message d'accès refusé) et adapter `home.spec.ts`
- [X] T020 [US1] Ajuster le bouton « Enregistrer » collant de `admin/pages/settings/settings.html` et la barre collante de `home-page.html` pour se placer au-dessus de la barre d'onglets (`bottom: var(--tabbar-h)`) sous 1024 px

**Checkpoint**: US1 démontrable à 390 px.

---

## Phase 4: User Story 2 — Naviguer sur ordinateur (P1)

**Goal**: menu latéral et en-tête de page.
**Independent Test**: à 1440 px, menu visible, entrée courante marquée.

- [X] T021 [P] [US2] Test `admin/layout/bo-sidebar.spec.ts` : logo, groupes titrés, entrée active marquée (`aria-current="page"`), pied (initiales, nom, rôle, bouton de déconnexion), zones ≥ 44 px
- [X] T022 [P] [US2] Test `admin/layout/bo-page-header.spec.ts` : titre `h1`, projection du contenu (actions)
- [X] T023 [US2] Créer `admin/layout/bo-sidebar.ts` (`bo-sidebar`, `hidden lg:flex`, largeur 264 px, fond `navy`) d'après la planche `BoSidebar`
- [~] T024 [US2] Créer `admin/layout/bo-page-header.ts` (titre + `<ng-content>`) d'après l'en-tête de `BO-PC-Accueil` ; l'utiliser dans `home-page`, `settings`, `users`, `password`
- [X] T025 [US2] Test et correction de la bascule : à 1023 / 1024 px (Vitest + `matchMedia` simulé, ou Playwright) la page courante et la saisie d'un formulaire sont conservées (SC-005)

---

## Phase 5: User Story 3 — Rôles (P1)

**Goal**: ne voir que ce que le rôle permet.
**Independent Test**: un éditeur ne voit pas « Paramètres du site ».

- [X] T026 [US3] Compléter `navigation.service.spec.ts` (T007) avec le jeu d'onglets « trésorier » défini mais inactif (le rôle n'existe pas encore) et la règle « une entrée sans rôle autorisé n'est jamais affichée »
- [X] T027 [US3] Test dans `admin/layout/bo-shell.spec.ts` : un éditeur qui ouvre `/settings` est refusé comme avant (garde) même si l'entrée est masquée (US3.4)

---

## Phase 6: User Story 4 — Compte (P2)

- [X] T028 [P] [US4] Test : la carte (sidebar et « Plus ») pointe vers `/password` ; « Voir le site » ouvre l'adresse publique ; « Se déconnecter » appelle `SessionService.logout()` puis route vers `/login`
- [X] T029 [US4] Câbler la carte, « Voir le site » et la déconnexion dans `bo-sidebar.ts` et `more.ts` ; l'adresse du site vient de la configuration existante (pas de valeur en dur)

---

## Phase 7: User Story 5 — Clavier et lecteur d'écran (P2)

- [X] T030 [P] [US5] Test `admin/layout/bo-shell.spec.ts` : « Aller au contenu » est le premier élément focalisable ; l'activer place le focus sur `#content` ; test axe de la coque à 390 px et 1440 px (viewport simulé)
- [X] T031 [US5] Vérifier `prefers-reduced-motion` (aucune animation obligatoire) et le focus visible de chaque entrée (jetons de `tokens.css`)

---

## Phase 8: Polish & cross-cutting

- [X] T032 [P] Parcours Playwright `web/e2e/navigation.spec.ts` (exécuté le 2026-10-10 dans les formats mobile et desktop 1440 px, spec 019 : verts, avec « Aller au contenu », pastille « N à compléter », bascule descendante et 1440 px) : connexion par lien, navigation mobile (Accueil → Plus → Paramètres), navigation PC (menu), déconnexion
- [X] T033 [P] Mettre à jour `web/CLAUDE.md` et `docs/specs-input/` si une règle a changé ; mettre à jour `README` de `projects/ui` (nouveaux composants)
- [X] T034 Comparer chaque écran de la coque aux planches distantes (390 px et 1440 px) ; consigner les écarts dans `research.md`
- [X] T035 `cd web && npm run build && npm test` verts ; lancer les sous-agents `revue-spec`, `revue-securite`, `revue-a11y-rtl` sur le diff et consigner le bilan dans `checklists/revues.md`

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 (bloque tout) → US1 (MVP) → US2 → US3 (surtout des tests, après US1) → US4 → US5 → Polish.
- T015, T016 dépendent de T008 à T012 ; T017 dépend de T015, T016, T023 (la coque inclut le menu latéral : créer d'abord un `bo-sidebar` minimal ou enchaîner US2).
- Parallèle : T004 à T006 ; T008 à T010 ; T013, T014 ; T021, T022.

## Implementation Strategy

MVP = Phase 1 + 2 + US1 (barre d'onglets, « Plus », coque, routes). Puis US2 (menu latéral), puis rôles, compte et accessibilité, puis polish. Chaque phase se termine par `npm run build && npm test` verts.

## Notes de livraison

- `bo-page-header` n'est adopté que par le tableau de bord et « Plus » : les écrans existants (SPEC 002, 004, 001) gardent leur en-tête jusqu'à leur refonte à la maquette.
- Les deux navigations ont des noms distincts (« Menu du backoffice », « Navigation du backoffice ») : axe refuse deux repères identiques.
- Reste à faire : comparaison visuelle (T034), revues (T035).
