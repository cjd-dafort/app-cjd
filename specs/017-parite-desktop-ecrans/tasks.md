---

description: "Tâches de la SPEC 017 — Parité desktop des écrans livrés"
---

# Tasks: Parité desktop des écrans livrés

**Input**: documents de `/specs/017-parite-desktop-ecrans/` — plan.md, spec.md, research.md (R-xx), data-model.md, contracts/ui-layout.md, quickstart.md

**Prerequisites**: constitution v1.2.0 ; specs 001 à 004, 016 et 019 livrées (les parcours dans les deux formats et le balayage de largeurs servent de filet) ; pile de développement lancée (voir `web/README.md` : Node ≥ 24, JDK 25, API avec `CJD_COOKIE_SECURE=false CJD_MEDIA_SERVE=true`).

**Tests**: INCLUS — constitution, principe IX. Écrire chaque test avant son implémentation et vérifier qu'il échoue. Chaque composant visuel : test Vitest + test axe.

**Organization**: tâches groupées par user story ; chaque story est testable seule (voir « Dépendances »).

## Format: `[ID] [P?] [Story] Description`

- **[P]** : parallélisable (fichiers différents, aucune dépendance en cours)
- **[Story]** : US1 à US4 (voir spec.md)
- Front admin : `web/projects/admin/src/app/` (abrégé `admin/`) ; bibliothèque partagée : `web/projects/ui/src/lib/` (abrégé `ui/`) ; parcours : `web/e2e/`
- Identifiants en anglais (ADR-0008, `docs/glossary.md`) ; commentaires et messages en français ; propriétés CSS logiques ; couleurs par jetons
- **Avant tout composant visuel** : relire la planche correspondante sur l'artifact distant (https://claude.ai/artifact/YFL9PSt9dtQCKgJ1QmHkz4) avec l'outil Artifact ; `docs/design/` seulement en secours, en le signalant. Jamais de nom, d'e-mail ni de téléphone de démonstration repris comme contenu.

## Phase 1: Setup

- [X] T001 Relire sur l'artifact distant les planches `BO-PC-Connexion`, `BO-PC-Parametres`, `BO-Mobile-Connexion`, `BO-Mobile-Parametres`, `BO-Mobile-Plus` ; noter dans `specs/017-parite-desktop-ecrans/research.md` la version lue et tout écart nouveau
- [X] [P] (aucun jeton nouveau nécessaire : `border-line-soft`, `text-navy-text`, `text-navy-muted`, `bg-sand/60` existent) Ajouter à `web/projects/ui/src/styles/tokens.css` (et à `docs/design/jetons.md`) tout jeton absent des planches desktop (ex. fond du panneau d'accroche, bordure d'avertissement) ; aucune couleur en dur
- [X] T003 [P] Ajouter les termes `AuthShell`, `Dropzone` à `docs/glossary.md` s'ils manquent

## Phase 2: Foundational (bloquant)

- [X] T004 Mesurer l'état de départ : lancer `npx playwright test` (deux formats) et `npm run lighthouse` depuis `web/` ; consigner dans `research.md` que tout est vert avant les modifications (filet de non-régression, spec 019)

**Checkpoint**: base verte ; chaque story peut démarrer.

## Phase 3: User Story 1 — Se connecter sur ordinateur (P1)

**Goal**: connexion, lien magique, invitation et mot de passe en mise en page desktop (`BO-PC-Connexion`).

**Independent Test**: à 1440 px, parcourir lien, lien envoyé, mot de passe, mot de passe oublié ; comparer à la planche.

- [X] T005 [P] [US1] Test Vitest `admin/src/app/layout/bo-auth-shell.spec.ts` : panneau d'accroche présent, contenu projeté, un seul `h1` par page, classes `lg:` de la grille `560px | 1fr`, largeur maximale du contenu, propriétés logiques (rendu correct avec `dir="rtl"` posé sur le conteneur), test axe à 390 et 1440 px
- [X] T006 [US1] Créer `admin/src/app/layout/bo-auth-shell.ts` (préfixe `bo-`, standalone, `OnPush`, contenu limité à une largeur lisible à 1920 px) : sous `lg`, l'en-tête bleu actuel ; à partir de `lg`, grille `560px | 1fr`, panneau d'accroche (logo, « Le site du club, entre les mains du bureau. », texte d'appui, mention « Accès réservé aux membres du bureau du C.J.D. »), contenu 440 px centré ; propriétés logiques (R-01)
- [X] T007 [US1] Utiliser `bo-auth-shell` dans `admin/src/app/pages/login/login.html` : placer « Mot de passe oublié ? » sur la ligne de l'étiquette du champ à partir de `lg` ; états lien, « Vérifiez votre boîte e-mail » et mot de passe identiques au mobile (FR-006) ; adapter les tests de connexion (couverts par `magic-link.spec.ts` ; `login.spec.ts` inchangé, il passe tel quel)
- [X] T008 [P] [US1] Utiliser `bo-auth-shell` dans `admin/src/app/pages/link/link.html` (ouverture du lien magique et invitation, page hors coque) et couvrir la page par `e2e/magic-link.spec.ts` (panneau, axe, aux deux formats ; `link.spec.ts` inchangé, il passe tel quel)
- [X] T009 [P] [US1] Écran « Mon mot de passe » (page protégée, dans la coque : ne pas utiliser `bo-auth-shell`, voir R-03) : à partir de `lg`, formulaire dans une carte centrée de 448 px (`max-w-md`) avec son unique `h1` (pas d'en-tête de page : un second titre serait redondant) ; mobile inchangé ; `admin/src/app/pages/password/password.html` ; couvert par `e2e/magic-link.spec.ts` (carte, menu latéral, mêmes contenus, axe aux deux formats), `password.spec.ts` inchangé
- [X] T010 [US1] Ajouter à `web/e2e/magic-link.spec.ts` et `web/e2e/invitation.spec.ts` les assertions desktop : à ≥ 1024 px le panneau d'accroche est visible, à < 1024 px il est absent ; ordre de tabulation = ordre visuel (Tab dans l'ordre e-mail → bouton → bascule) ; axe à 390 et 1440 px ; mêmes textes visibles qu'en mobile (comparaison des textes de la page aux deux largeurs) ; contenu non étiré à 1920 px (largeur du formulaire ≤ 440 px)
- [X] T011 [US1] Comparer visuellement connexion, lien et mot de passe à 1440 px et 390 px aux planches (captures Playwright) en cochant la « Liste de contrôle de la comparaison visuelle » de `contracts/ui-layout.md` ; consigner les écarts dans `specs/017-parite-desktop-ecrans/checklists/revues.md`

**Checkpoint**: US1 vérifiable seule.

## Phase 4: User Story 2 — Paramètres et utilisateurs sur ordinateur (P1)

**Goal**: paramètres en deux colonnes, utilisateurs en tableau (`BO-PC-Parametres`).

**Independent Test**: à 1440 px, renseigner les numéros de don, enregistrer, inviter un membre depuis le tableau.

- [X] T012 [P] [US2] Tests Vitest `admin/src/app/pages/settings/settings.desktop.spec.ts` (nouveau, `settings.spec.ts` inchangé) : à ≥ 1024 px toutes les sections sont ouvertes et `aria-expanded` est absent ; < 1024 px le repli fonctionne et `aria-expanded` reflète l'état ; un seul bouton « Enregistrer » visible à la fois ; à ≥ 1024 px le bouton de section n'est pas focusable (`tabindex="-1"`) ; `dir="rtl"` conservé sur les champs arabes (matchMedia simulé)
- [X] T013 [US2] Adapter `admin/src/app/pages/settings/settings.html` et `settings.ts` (R-02) : grille `lg:grid-cols-2` pour Dons / Contact / Association / Réseaux ; sections toujours ouvertes et bouton de section inerte à partir de `lg` ; signal de viewport pour le seul `aria-expanded` et le `tabindex` du bouton de section ; en-tête de page (titre, pastille « N champs à compléter », bouton « Enregistrer » avec `form="form-settings"`) ; barre collante conservée sous `lg` ; champs arabes (`dir="rtl"`, `lang="ar"`) conservés
- [X] T014 [P] [US2] Tests Vitest `admin/src/app/pages/settings/users/users.desktop.spec.ts` (nouveau, `users.spec.ts` inchangé) : tableau avec `<th scope="col">` (Personne, Rôle, Connexion, Dernière activité, action) visible à ≥ 1024 px, liste visible en dessous, mêmes noms accessibles dans les deux, pied des trois rôles
- [X] T015 [US2] Adapter `admin/src/app/pages/settings/users/users.html` (R-04, R-05) : carte pleine largeur avec titre et « + Inviter un membre » dans l'en-tête de carte, `<table>` en `hidden lg:block`, liste en `lg:hidden`, rappel des trois rôles sur trois colonnes en pied ; routes et navigation inchangées ; aucune donnée de démonstration
- [X] T016 [US2] Ajouter à `web/e2e/settings.spec.ts` et `web/e2e/invitation.spec.ts` : deux colonnes visibles à 1440 px et sections repliables à 390 px ; tableau à 1440 px ; saisie conservée en redimensionnant 1440 → 1023 → 1440 ; axe aux deux largeurs ; mêmes textes visibles qu'en mobile ; contenu non étiré à 1920 px ; **durée** du parcours « renseigner les deux numéros de don » mesurée et inférieure à 2 minutes aux deux formats (SC-001)
- [X] T017 [US2] Comparer visuellement Paramètres et Utilisateurs à `BO-PC-Parametres` et `BO-Mobile-Parametres` (captures) en cochant la « Liste de contrôle de la comparaison visuelle » de `contracts/ui-layout.md` ; consigner dans `checklists/revues.md`

**Checkpoint**: US2 vérifiable seule.

## Phase 5: User Story 3 — Photo à la souris et au clavier (P1)

**Goal**: glisser-déposer dans le sélecteur ; recadrage prouvé à la souris et au clavier.

**Independent Test**: sur ordinateur, glisser une image dans le sélecteur, la recadrer à la souris puis au clavier seul.

- [X] T018 [P] [US3] Tests Vitest `ui/src/lib/media-picker/dropzone.spec.ts` : `drop` d'une image valide déclenche le même traitement que le bouton ; `drop` d'un fichier non pris en charge ou trop lourd affiche le même refus sans envoi ; plusieurs fichiers → le premier est retenu et le message « Un seul fichier à la fois : le premier est utilisé. » est affiché ; `dragover` pose l'état visuel et `preventDefault` ; un `drop` de fichier sur la fenêtre hors de la zone est neutralisé tant que le composant existe, gestionnaire retiré à la destruction ; le bouton « Choisir une photo » reste utilisable
- [X] T019 [US3] Implémenter le glisser-déposer dans `ui/src/lib/media-picker/media-picker.ts` et `media-picker.html` (R-06, `contracts/ui-layout.md`) : gestionnaires `dragenter`, `dragover`, `dragleave`, `drop` sur la zone, état `dragging`, appel de la **même méthode** de traitement que `choose`, `aria-describedby` vers « Glissez une image ici ou choisissez un fichier », garde de page sur `window` (retirée à la destruction), aucune couleur en dur, `prefers-reduced-motion` respecté
- [X] T020 [P] [US3] Tests Vitest `ui/src/lib/media-crop/media-crop.spec.ts` : déplacement à la souris (`pointerdown/move/up`), flèches et Maj, boutons de déplacement, zoom par curseur et par touches `+` et `−`, Échap ferme sans enregistrer, annonce `aria-live` de la zone choisie
- [X] T021 [US3] Ajouter les touches `+` et `−` (zoom) à `key()` dans `ui/src/lib/media-crop/media-crop.ts` et mentionner ces touches dans l'aide `crop-help` de `media-crop.html` (R-07) ; ne rien changer d'autre au recadrage
- [X] T022 [US3] Ajouter à `web/e2e/media.spec.ts` : dépôt d'une image par glisser-déposer (`dispatchEvent('drop')` avec `DataTransfer`) dans le projet desktop, refus d'un faux fichier, puis recadrage au clavier seul (Tab, flèches, `+`, validation) ; **mesurer la durée** « ajouter et décrire une photo » (< 2 minutes aux deux formats, SC-002) ; vérifier que le parcours tactile du projet mobile est inchangé
- [X] T023 [US3] Test axe sur le sélecteur avec la zone de dépôt et sur la fenêtre de recadrage à 390 px et 1440 px (`web/e2e/media.spec.ts` (`verifyAccessibility` sur le dépôt en desktop et sur le recadrage au clavier aux deux formats) ; `ui/src/lib/media-picker/a11y.spec.ts` inchangé)

**Checkpoint**: US3 vérifiable seule.

## Phase 6: User Story 4 — Parité visible dans les maquettes (P2)

**Goal**: toute planche mobile d'un écran de détail a sa planche desktop, tracée.

**Independent Test**: l'artifact et la spec fonctionnelle listent `BO-PC-Action` et `BO-PC-Message`.

- [X] T024 [US4] Ajouter à `docs/reference/specification-fonctionnelle-cjd.md` (§7, traçabilité) `BO-PC-Action` → spec 006 et `BO-PC-Message` → spec 009, et les marquer « planche à concevoir » tant qu'elles n'existent pas dans l'artifact
- [X] T025 [P] [US4] Mettre à jour `docs/design/README.md` : liste des planches mobile/desktop par écran et écarts connus (`BO-PC-Action`, `BO-PC-Message` absentes ; planches caisse/rapports présentes dans l'artifact mais pas dans `docs/design/ecrans/`)
- [X] T026 [P] [US4] Créer `docs/specs-input/017-parite-desktop-ecrans/planches-a-concevoir.md` (livrable d'US4) : demande de conception pour `BO-PC-Action` et `BO-PC-Message` (contenu des planches mobiles correspondantes à décliner en 1440 px), à transmettre à la personne qui tient l'artifact ; ne jamais modifier l'artifact sans demande explicite

## Phase 7: Polish & transverse

- [X] T027 [P] (SC mis à jour ; ligne « II » des plans laissée en ⚠️ tant que T031 n'est pas validé) Mettre à jour `specs/002-parametres-site/spec.md` et `specs/003-gestion-medias/spec.md` : critères « au téléphone comme sur ordinateur » (SC-001 de la 017 et SC-002) ; ligne « II » des plans 001 à 004 de ⚠️ à ✅ une fois les écarts résorbés
- [X] T028 [P] Mettre à jour `web/README.md` (tests de mise en page desktop) et `web/CLAUDE.md` (composant `bo-auth-shell`, règle `lg:` pour la bascule)
- [X] T029 Exécuter `quickstart.md` de bout en bout ; `cd web && npm run build && npm test` verts ; `npx playwright test` (deux formats + balayage) vert ; `npm run lighthouse` sans régression
- [X] T030 Lancer `revue-spec`, `revue-a11y-rtl` et `revue-securite` (téléversement par glisser-déposer) sur le diff ; consigner dans `specs/017-parite-desktop-ecrans/checklists/revues.md`
- [ ] T031 Obtenir la validation de la personne qui tient les maquettes pour l'écart consigné dans `plan.md` (Complexity Tracking : lien magique, invitation, mot de passe, média sans planche propre) et reporter sa réponse dans `checklists/revues.md` ; sans réponse, ne pas fusionner T008 ni T009

- [X] T032 Correctif hors périmètre initial : `@source not "../../admin"` dans `web/projects/site/src/styles.css` (le CSS du site embarquait les classes du backoffice, LCP mobile > 2,5 s) ; voir `research.md` (T029)

## Dépendances

- Phase 1 → Phase 2 → US1…US4 ; T004 précède toute modification.
- US1, US2, US3 et US4 sont indépendantes entre elles après T004. US1 introduit `bo-auth-shell` (T006) que ni US2 ni US3 n'utilisent.
- Dans chaque story : test d'abord (T005, T012, T014, T018, T020), puis implémentation, puis parcours Playwright.
- T022 dépend de T019 et T021 ; T027 à T031 dépendent des quatre stories ; T031 conditionne la fusion de T008 et T009.

## Parallèle

- T002 ‖ T003 ; T008 ‖ T009 (après T006) ; T012 ‖ T014 ; T018 ‖ T020 ; T025 ‖ T026 ; T027 ‖ T028.
- Après T004, US3 (`ui/`) peut avancer en parallèle d'US1 et US2 (`admin/`).

## Stratégie

MVP = US1 (porte d'entrée), puis US2 (fonctions P1 des specs 001 et 002), US3 (glisser-déposer, seule vraie fonction manquante), US4 (documentation), Polish. Le balayage de largeurs et les parcours de la spec 019 tournent après chaque story pour détecter toute régression.
