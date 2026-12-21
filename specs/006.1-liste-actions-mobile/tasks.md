---

description: "Tâches de la SPEC 006.1 — Liste des actions sur mobile"
---

# Tasks: Liste des actions sur mobile

**Input**: documents de `/specs/006.1-liste-actions-mobile/` — plan.md, spec.md, research.md (R-xx), data-model.md,
contracts/actions-list-screen.md, quickstart.md

**Prerequisites**: SPEC 006 (liste, éditeur, `GET /api/admin/actions`), 016/017 (coque mobile et desktop), 019
(balayage des largeurs, Lighthouse) livrées ; planche `BO-Mobile-Actions` relue dans l'artifact le 2026-12-21.

**Tests**: INCLUS (principe IX) ; table scénarios → tests dans `quickstart.md`.

**Organization**: par user story ; US1 (MVP) aligne la liste mobile sur la planche ; US2 garantit la même liste sur
ordinateur. Aucun changement dans `api/`.

## Format: `[ID] [P?] [Story] Description`

- Abréviations : `admin/` = `web/projects/admin/src/app/`, `ui/` = `web/projects/ui/src/lib/`, `e2e/` = `web/e2e/`
- Repères d'écran : `contracts/actions-list-screen.md` ; ne renommer aucun identifiant existant (`#actions-heading`,
  `#button-new-action`, `#actions-year-<début>`, `#actions-search`, `#actions-status`, `#actions-panel`,
  `#action-<id>`, `#action-<id>-up|down`, `#actions-empty`).

## Phase 1: Setup

- [X] T001 Vérifier que la planche n'a pas changé depuis le plan : relire `project/BO-Mobile-Actions.dc.html` dans
  l'artifact (lecture seule) ; si elle diffère de `docs/design/sources/BO-Mobile-Actions.dc.html`, noter l'écart dans
  `specs/006.1-liste-actions-mobile/research.md` (R-04) avant de coder

## Phase 2: Foundational (extensions de composants `ui`, R-03 et R-05)

**⚠️ CRITICAL** : US1 en dépend ; les deux tâches sont indépendantes l'une de l'autre.

- [X] T002 [P] `ui/segmented-tabs/segmented-tabs.ts` : entrée facultative `maxColumns = input<number | null>(null)` ;
  `columns()` = `repeat(min(nombre d'onglets, maxColumns), minmax(0, 1fr))`, segments suivants à la ligne ; défaut
  inchangé (tous sur une ligne) ; navigation clavier (flèches, Début, Fin) inchangée. Tests dans
  `ui/segmented-tabs/segmented-tabs.spec.ts` : 4 onglets avec `maxColumns=3` → 3 colonnes ; sans `maxColumns` → 4 ;
  flèche droite du 3ᵉ au 4ᵉ onglet ; axe sans violation
- [X] T003 [P] `ui/sortable-list/sortable-list.ts` : entrée facultative `listClass = input('')` ajoutée aux classes du
  `<ul>` (défaut : `flex flex-col gap-1.5` actuel conservé quand vide) ; documenter dans le commentaire du composant.
  Tests dans `ui/sortable-list/sortable-list.spec.ts` : la classe est appliquée au `<ul>` ; boutons Monter /
  Descendre et annonce inchangés ; axe sans violation

**Checkpoint** : `cd web && npx vitest run projects/ui` vert ; les autres écrans utilisant ces composants sont inchangés.

---

## Phase 3: User Story 1 — Retrouver une action au téléphone (Priority: P1) 🎯 MVP

**Goal** : la liste mobile suit `BO-Mobile-Actions` (en-tête collé, carte unique, vignette 64 px, chevron, aide) en
gardant les fonctions de la SPEC 006.

**Independent Test** : en 390 px, deux actions dans l'année en cours (une publiée à description AR vide, un
brouillon) et une dans l'année précédente ; toucher « Actions », vérifier statuts et « AR incomplet », changer
d'année, ouvrir l'action, revenir : même année.

### Tests for User Story 1 ⚠️ (écrits d'abord, en échec)

- [X] T004 [P] [US1] `admin/pages/actions/actions-page.spec.ts` : US1-1 — à l'ouverture, l'onglet de
  `currentSchoolYear` est `aria-selected="true"` et seules ses actions s'affichent, chacune avec vignette (ou
  emplacement neutre si `thumbnail` est `null`), titre, statut (« Brouillon » / « Publié ») et « AR incomplet » quand
  `arIncomplete` est vrai ; FR-008 — le nom accessible du lien `#action-<id>` (texte calculé du lien) contient le
  titre, le statut et « AR incomplet » quand elle s'applique, et le chevron n'y figure pas (`aria-hidden`)
- [X] T005 [P] [US1] `admin/pages/actions/actions-page.spec.ts` : US1-2 — libellé « AAAA-AAAA · n » où n compte toutes
  les actions de l'année, brouillons compris ; une recherche ou un filtre de statut ne change pas n ; l'année en
  cours sans action est proposée avec « · 0 »
- [X] T006 [P] [US1] `admin/pages/actions/actions-page.spec.ts` : US1-3 — choisir une autre année n'affiche que ses
  actions, dans l'ordre du site (mise en avant d'abord, puis `position`) ; US1-7 — une action `PUBLISHED_MODIFIED`
  affiche « Modifications non publiées »
- [X] T007 [P] [US1] `admin/pages/actions/actions-page.spec.ts` : US1-6 — après `editing` vrai puis faux et un
  rechargement (`service.changes()`), l'année choisie (non courante) est conservée ; cas limites : année vide →
  `#actions-empty` « Aucune action pour cette année. » ; erreur de chargement → `role=alert`, aucune ligne ; après
  l'erreur, une nouvelle instance de la page (retour sur l'onglet) relance `service.list()` et affiche la liste ;
  aide `#actions-hint` présente au téléphone, complète avec plusieurs actions, sans « les flèches… » quand la liste
  n'est pas réordonnable (filtre actif ou une seule action) ; sélecteur d'année passé avec `maxColumns` = 2 (valeur mesurée, voir research R-03).
  « Aucune action ne correspond. » reste couvert par le test existant « filtre par statut et recherche (US6.2) »,
  à garder vert
- [X] T008 [P] [US1] `e2e/actions-list.spec.ts` (nouveau, projets `mobile` et `desktop`) : données créées par l'API
  comme dans `e2e/actions.spec.ts` (deux actions dans l'année en cours dont une publiée sans description AR, un
  brouillon ; une dans l'année précédente ; nettoyage en `afterAll`) ; US1-1 (onglet « Actions » de la barre ou du
  menu → statuts, « AR incomplet »), US1-2 (compteurs), US1-3 (changer d'année), US1-4 (toucher une ligne → URL
  `/actions/<id>`, éditeur visible ; au téléphone la liste est masquée), US1-5 (« Nouvelle » → `/actions/new`), US1-6
  (au téléphone, retour à la liste : même année) ; SC-001 — parcours sans étape superflue depuis le tableau de bord :
  onglet « Actions », année précédente, action (3 touchers, compter les `click` du parcours) ; R-02 — au téléphone,
  après défilement de la fenêtre jusqu'à la dernière ligne, `#actions-heading` et le sélecteur d'année restent dans
  la zone visible ; `expectNoHorizontalScroll` et `verifyAccessibility`
  **Fait** : `e2e/actions-list.spec.ts` vert en `mobile` et `desktop` (2026-12-21, pile locale, API sans mode démonstration) ; le parcours à trois touchers est compté sur le chemin, le menu latéral desktop ajoute l'ouverture de « Contenu du site ».
- [X] T009 [P] [US1] `e2e/actions-list.spec.ts` : cas limite rôle — un compte trésorier ne voit pas l'onglet
  « Actions » et `GET /api/admin/actions` lui répond 403 ; sans session, 401
  **Fait** : vert dans les deux formats ; la route renvoie un trésorier à l'accueil, `GET /api/admin/actions` répond 403 puis 401 sans session.

### Implementation for User Story 1

- [X] T010 [US1] `admin/pages/actions/actions-page.html` — en-tête mobile (R-02) : titre « Actions », lien
  `#button-new-action` libellé « Nouvelle » dans les deux formats (supprimer la variante « Nouvelle action »), hauteur
  ≥ 44 px (`min-h-11`), et `ui-segmented-tabs` avec `[maxColumns]="2"`, regroupés dans un en-tête `sticky top-0`
  `bg-white` `border-b border-line` au téléphone (`lg:static` sur ordinateur) ; c'est la fenêtre qui défile (aucun
  conteneur à `overflow` dans `layout/bo-shell.ts`, vérifié le 2026-12-21) : ne pas ajouter d'`overflow` sur
  `<main>` ni sur la section, sinon `sticky` cesse de fonctionner ; sur ordinateur (`lg:`), présentation actuelle de
  la colonne ; recherche et filtre de statut sous l'en-tête
- [X] T011 [US1] `admin/pages/actions/actions-page.html` — lignes (R-05, R-06) : `ui-sortable-list` avec `listClass`
  carte au téléphone (`bg-white border border-line rounded-card overflow-hidden divide-y divide-line`, aspect actuel
  rétabli en `lg:`) ; vignette `size-16 rounded-[10px] object-cover` au téléphone et `lg:h-10 lg:w-[52px]
  lg:rounded-lg` sur ordinateur, `loading="lazy"`, `alt=""` ; emplacement neutre même taille sans photo ; titre
  `text-[15.5px] font-semibold` ; chevron `ui-icon name="chevron"` décoratif, retourné en RTL, `lg:hidden` ; ligne
  « modifié par » et pastille « Mise en avant » conservées ; jetons seulement, propriétés logiques seulement
- [X] T012 [US1] `admin/pages/actions/actions-page.html` — aide `#actions-hint` sous la carte au téléphone : « Le site
  affiche les actions publiées de l’année choisie. Touchez une action pour la modifier, les flèches pour changer son
  ordre. » (sans la seconde moitié si la liste n'est pas réordonnable) ; remplace au téléphone la consigne « Utilisez
  les flèches… » ; consigne desktop « Glissez les actions ou utilisez les flèches… » inchangée
- [X] T013 [US1] `admin/pages/actions/actions-page.ts` : mettre à jour le commentaire de classe (planche
  `BO-Mobile-Actions` au téléphone, `BO-PC-Actions` sur ordinateur) ; aucune logique nouvelle attendue (R-07) — si
  T007 échoue, corriger `load()` pour ne réinitialiser `year` que si l'année choisie a disparu

**Checkpoint** : T004 à T009 verts en `mobile` ; la liste correspond à la planche en 390 px.

---

## Phase 4: User Story 2 — Même liste sur ordinateur (Priority: P1)

**Goal** : la colonne de gauche de `BO-PC-Actions` montre les mêmes informations, à côté de l'éditeur.

**Independent Test** : mêmes données en 1440 px ; mêmes années, compteurs, statuts, alertes ; cliquer une action
l'ouvre à droite et la ligne est mise en évidence.

### Tests for User Story 2 ⚠️

- [X] T014 [P] [US2] `e2e/actions-list.spec.ts` (projet `desktop`) : US2-1 — la colonne affiche les mêmes années,
  compteurs, titres, statuts et « AR incomplet » que le projet `mobile` (mêmes assertions partagées) ; US2-2 — clic sur
  une ligne : éditeur dans le panneau de droite, liste toujours visible, lien `aria-current="page"` ; clic sur
  « Nouvelle » : `#actions-choose` disparaît, éditeur vide à droite
  **Fait** : vert en `desktop`.
- [X] T015 [P] [US2] `admin/pages/actions/actions-page.spec.ts` : en mode `wide`, liste et éditeur coexistent ; pas de
  chevron visible ; aide mobile `#actions-hint` masquée ; consigne « Glissez… » présente

### Implementation for User Story 2

- [X] T016 [US2] `admin/pages/actions/actions-page.html` : vérifier que les classes `lg:` de T010-T012 rétablissent
  exactement la colonne `BO-PC-Actions` (fond `bg-sand`, vignette 52 × 40, ligne ouverte encadrée `border-navy`
  sur fond blanc) ; corriger si T014/T015 échouent
  **Fait** : colonne vérifiée par test et par capture à 1440 px ; seul écart voulu : les années passent avant la recherche (comme sur la planche).

**Checkpoint** : US1 et US2 vertes en `mobile` ET `desktop`.

---

## Phase 5: Polish & Cross-Cutting Concerns

- [X] T017 [P] `e2e/widths.spec.ts` : ajouter `/actions` aux écrans balayés de 360 à 1920 px (SC-004), avec les
  années réelles (calculées de 2024-2025 à l'année en cours : 3 au 2026-12-21 ; une 4ᵉ ne peut pas être créée par des
  données, le passage à la ligne à 4 années est couvert par le test unitaire de T002) et une action au titre de
  140 caractères (limite de la SPEC 006) : aucun défilement horizontal, titre entièrement lisible
  **Fait** : `/actions` était déjà dans le balayage (écran livré de `navigation.ts`) ; ajout d'une action au titre de 140 caractères et de la vérification « titre non coupé » ; `/actions` est propre de 360 à 1920 px. Le balayage reste rouge sur `/settings/users @ 1024px` (tableau à 1178 px), écart **antérieur à cette spec** (mesuré aussi sur `origin/main`).
- [X] T018 [P] `e2e/admin-lighthouse.spec.ts` : ajouter `/actions` à `LH_SCREENS` par défaut (accessibilité ≥ 95,
  mobile et desktop)
  **Fait** : `/actions` ajouté à `LH_SCREENS` par défaut ; la mesure (accessibilité ≥ 95) n'a **pas** été lancée : elle exige la pile de production (voir l'en-tête du fichier), axe est vert dans les E2E.
- [X] T019 `cd web && npm run format && npm run build && npm test` puis
  `npx playwright test e2e/actions-list.spec.ts e2e/actions.spec.ts e2e/widths.spec.ts` (pile de dev lancée) ; tout
  vert, sans régression de la SPEC 006 (`e2e/actions.spec.ts`)
  **Fait** : `npm test` (site 228, admin 560, ui 201) et `npm run build` verts ; Prettier propre sur les fichiers de la spec (`password-form.html` déjà mal formaté sur `main`, hors périmètre).
- [X] T020 Dérouler `specs/006.1-liste-actions-mobile/quickstart.md` à la main en 390 px et 1440 px
  **Fait** : étapes 1 à 5 du guide vérifiées par E2E et captures à 390 et 1440 px ; l'étape 6 (4 années) est couverte par le test unitaire de `maxColumns`, une 4ᵉ année ne pouvant pas exister avant 2027.
- [X] T021 Revues avant PR : `revue-spec`, `revue-securite`, `revue-a11y-rtl` sur le diff ; corriger les points
  bloquants. `verification-maquette` (mode A, fichiers `web/` modifiés) : présenter le rapport et les écarts R-04 à
  l'utilisateur, n'implémenter que les lots validés
  **Fait** : `revue-securite` sans remarque ; `revue-spec` sans écart (remarque : test de la ligne « modifié par » ajouté) ; `revue-a11y-rtl` : focus sous l'en-tête collé et direction des titres arabes corrigés (research R-09) ; `verification-maquette` : écarts soumis à l'utilisateur, lot validé appliqué (research R-10).
- [ ] T022 Mettre la spec au statut « Implemented », cocher les tâches, mettre à jour la carte Trello, ouvrir la PR
  (`gh pr create`)

---

## Dependencies & Execution Order

- **Setup (T001)** → **Foundational (T002, T003)** → **US1** → **US2** → **Polish**.
- US2 dépend de US1 (mêmes fichiers : `actions-page.html`) ; ses tests peuvent être écrits en même temps que ceux
  d'US1.
- Dans chaque story : tests (en échec) → implémentation → tests verts.
- T010, T011, T012 touchent le même fichier : séquentiels.

## Parallel Opportunities

- T002 ∥ T003 (deux composants `ui`).
- T004-T009 ∥ entre eux côté écriture (T004-T007 même fichier de spec : les écrire ensemble ; T008-T009 fichier E2E).
- T014 ∥ T015 ; T017 ∥ T018.

```text
# Lancer ensemble :
T002 ui/segmented-tabs  |  T003 ui/sortable-list
T004-T007 actions-page.spec.ts  |  T008-T009 e2e/actions-list.spec.ts
T017 widths.spec.ts  |  T018 admin-lighthouse.spec.ts
```

## Implementation Strategy

- **MVP** : Phases 1-3 (US1) — la liste mobile conforme à la planche, testée en mobile.
- **Incrément 2** : US2 — parité desktop vérifiée, puis Polish (largeurs, Lighthouse, revues, PR).
- Commits : un par phase (`feat(006.1): …`, `test(006.1): …`).
