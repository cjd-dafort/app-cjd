---

description: "Tâches de la SPEC 006.2 — Historique et suppression d'une action"
---

# Tasks: Historique et suppression d'une action

**Input**: documents de `/specs/006.2-historique-suppression-action/` — plan.md, spec.md, research.md (R-xx),
data-model.md, contracts/action-revisions-api.yaml, quickstart.md

**Prerequisites**: SPEC 006 (actions, cycle Enregistrer / Aperçu / Publier, suppression ADMIN, journal), 011
(journal d'activité), 003/003.1 (médiathèque, cadrages), 016/017 (coque) livrées ; planches lues dans l'artifact le
2026-12-22.

**Tests**: INCLUS (principe IX) ; un test par scénario d'acceptation (table dans `quickstart.md`).

**Organization**: par user story ; US1 = historique et restauration (MVP) ; US2 = confirmation de suppression. Les deux
sont P2 et indépendantes une fois la phase 2 faite.

## Format: `[ID] [P?] [Story] Description`

- Abréviations : `content/` = `api/src/main/java/mr/cjd/site/content/`, `ctest/` =
  `api/src/test/java/mr/cjd/site/content/`, `migration/` = `api/src/main/resources/db/migration/`, `admin/` =
  `web/projects/admin/src/app/`, `e2e/` = `web/e2e/`
- Identifiants anglais (ADR-0008) ; messages et libellés en français.

## Phase 1: Setup

- [X] T001 Relire dans l'artifact (lecture seule) `project/BO-Mobile-Action-Historique.dc.html`,
  `project/BO-PC-Action-Historique.dc.html`, `project/BO-Mobile-Action.dc.html`, `project/BO-PC-Actions.dc.html` ; si
  une planche a changé depuis le 2026-12-22, noter l'écart dans `specs/006.2-historique-suppression-action/research.md`
  (R-10) avant de coder
- [X] T002 [P] Ajouter au glossaire `docs/glossary.md` (R-11) : « Version d'une action » = `revision` (table
  `action_revision`), « Restaurer une version » = `restore` (distinct de la restauration de sauvegarde
  `infra/backup/restore.sh`), « Historique » = `history` (route du backoffice)

## Phase 2: Foundational (données et écriture des versions)

**⚠️ CRITICAL** : US1 en dépend entièrement ; US2 dépend de T003 (cascade) et de T010.

- [X] T003 Créer `migration/V006_2__action_revisions.sql` (data-model) : table `action_revision` — `id uuid` PK (UUID
  v7) ; `action_id uuid NOT NULL REFERENCES action(id) ON DELETE CASCADE` ; `kind text NOT NULL CHECK (kind IN
  ('CREATED','SAVED','PUBLISHED','RESTORED'))` ; `content jsonb NOT NULL` (format du JSON `draft` de la 006) ;
  `restored_from_id uuid NULL REFERENCES action_revision(id) ON DELETE SET NULL` ; `created_by uuid NULL REFERENCES
  users(id)` (sans `ON DELETE`, comme `action`) ; `created_at timestamptz NOT NULL` ; index `(action_id, id DESC)`. Dans la même
  migration, versions initiales (R-07) : pour chaque action avec `published_at IS NOT NULL`, une `PUBLISHED`
  construite par `jsonb_build_object` depuis les colonnes publiées et `action_result` (clés `photoId`, `date`,
  `schoolYear`, `place`, `title`, `description`, `shortNote`, `featured`, `results` avec `admitted`, `total`,
  `label`), auteur `published_by`, date `published_at` ; puis, si `draft IS NOT NULL`, une `SAVED` avec `draft`,
  `updated_by`, `updated_at` ; sinon, si aucune des deux, une `CREATED` avec la version de travail, `created_by`,
  `created_at`. Identifiants `uuidv7()`. Aucune instruction non transactionnelle ; ajout seul (N-1)
- [X] T003b Lot de démonstration `api/src/main/resources/db/demo/V006_2__action_revisions.sql` : le lot de la SPEC 025
  insère les huit actions de démonstration par SQL **après** la migration de structure, qui ne peut donc pas les
  reprendre ; ce lot leur crée leur version `PUBLISHED` initiale (seulement celles sans aucune version)
- [X] T004 [P] Créer `content/domain/RevisionKind.java` (`CREATED`, `SAVED`, `PUBLISHED`, `RESTORED`) et l'entité
  `content/domain/ActionRevision.java` (champs du data-model, `content` en `@JdbcTypeCode(SqlTypes.JSON)` de type
  `ActionContent`, jamais modifiée après création ; fabrique `ActionRevision.of(Action, RevisionKind, UUID actor,
  Instant when)` qui prend `action.workingVersion()` sauf pour `PUBLISHED` qui prend `action.contentPublished()`) et
  `content/infra/ActionRevisionRepository.java` (page de 21 lignes par `action_id` et `id < before`, ordre `id DESC` ;
  première `PUBLISHED` d'une action ; existence par `id` et `action_id`)
- [X] T005 Écrire la version dans la même transaction que l'opération dans `content/domain/ActionService.java` (R-02) :
  `create` → `CREATED` ; `save` → `SAVED` seulement si `action.saveDraft(...)` renvoie vrai ; `publish` → `PUBLISHED`.
  Dépublier et réordonner n'écrivent rien
- [X] T006 [P] Test `ctest/ActionRevisionWritingTests.java` (Testcontainers) : création → 1 `CREATED` ;
  enregistrement modifiant le titre AR → `SAVED` ; enregistrement identique → aucune version (cas limite) ; changer la
  mise en avant puis enregistrer → `SAVED` (Clarifications) ; publier → `PUBLISHED` au contenu publié ; dépublier et
  réordonner → aucune version ; échec de validation à l'enregistrement → aucune version (atomicité)
- [X] T007 [P] Test `ctest/ActionRevisionMigrationTests.java` : base migrée jusqu'à `V006` puis peuplée (une action
  publiée sans brouillon, une publiée avec brouillon, un brouillon jamais publié), puis migration `V006_2` : versions
  initiales, auteurs et dates attendus, contenu `PUBLISHED` égal à `contentPublished()` (résultats compris) ; action sans `published_by` → version à
  `created_by` nul ; via l'API, la plus ancienne version porte `initial: true`

**Checkpoint** : `./mvnw verify` vert ; chaque opération laisse sa version.

---

## Phase 3: User Story 1 — Revenir à une version précédente (Priority: P2) 🎯 MVP

**Goal**: consulter les versions d'une action (date, auteur, ce qui a changé, en ligne / de travail) et en restaurer
une dans la version de travail sans rien publier.

**Independent Test**: créer, publier, remplacer la photo et publier, modifier le titre AR et enregistrer ; ouvrir
« Historique » en 390 px puis 1440 px ; quatre entrées ; restaurer « Première publication » ; la version de travail
reprend ce contenu, le site est inchangé, l'écran affiche « Modifications non publiées ».

### Tests for User Story 1 ⚠️

> Écrire ces tests d'abord ; ils doivent échouer avant l'implémentation.

- [X] T008 [P] [US1] Test de contrat et d'autorisation `ctest/ActionRevisionSecurityTests.java` (scénario 6) :
  `GET /api/admin/actions/{id}/revisions` et `POST /api/admin/actions/{id}/revisions/{revisionId}/restore` → 401
  sans session, 403 pour TREASURER, 200 pour EDITOR et ADMIN ; POST sans jeton CSRF → 403 ; `revisionId` d'une autre
  action → 404 ; action inconnue → 404
- [X] T009 [P] [US1] Tests `ctest/ActionRevisionTests.java` : scénario 1 `listsRevisionsNewestFirstWithRoles` (ordre,
  `role` WORKING / ONLINE / PAST selon data-model « États calculés », `createdBy`, `changes`, `firstPublication`,
  `initial`) ;
  scénario 2 `restoreCopiesIntoWorkingVersionOnly` (contenu champ par champ, mise en avant comprise ; lecture
  publique `GET /api/public/actions` inchangée) ; scénario 3 `restoreCreatesRevisionAndActivity` (`RESTORED` en tête
  avec `restored_from_id`, entrée de journal `action.restored`) ; scénario 4 `publishAfterRestoreAddsOnlineRevision` ;
  scénario 5 `workingAndOnlineAreNotRestorable` (409 `REVISION_NOT_RESTORABLE`) ; cas limites : version identique →
  200 `unchanged: true` sans nouvelle version ; version périmée → 409 de la 006 (auteur et heure) ; photo supprimée de
  la médiathèque → `photoId` nul et avertissement `PHOTO_MISSING` ; statut `PUBLISHED` après un enregistrement revenu
  au contenu publié → pas d'entrée WORKING ; action jamais publiée → aucune ONLINE ; 45 versions → pages de 20, 20, 5
  et `hasMore` ; auteur désactivé → nom toujours renvoyé ; version initiale reprise par la migration (plus ancienne,
  `kind` ≠ `CREATED`) → `initial: true`, `changes` vide, `firstPublication: false`
- [X] T010 [P] [US1] Test unitaire `ctest/RevisionChangesTests.java` : titre AR ajouté → `title/ar/ADDED` ; photo
  remplacée → `photo/MODIFIED` ; 2 résultats ajoutés → `results/ADDED/count=2` ; mise en avant activée →
  `featured/ADDED` ; contenu identique → liste vide

### Implementation for User Story 1

- [X] T011 [P] [US1] `content/domain/RevisionChanges.java` (+ record `Change(field, language, kind, count)`) :
  comparaison de deux `ActionContent` sur `photo`, `date`, `schoolYear`, `place`, `title`, `description`,
  `shortNote` (par langue `fr` / `ar`), `featured`, `results` ; `kind` ∈ `ADDED`, `MODIFIED`, `REMOVED` (R-04)
- [X] T012 [US1] `ActionService.history(UUID id, UUID before)` dans `content/domain/ActionService.java` : lit 21
  lignes, calcule `role` (R-03 : ONLINE = `PUBLISHED` la plus récente si `isOnline()` ; WORKING = la plus récente si
  statut `DRAFT` ou `PUBLISHED_MODIFIED` ; sinon PAST), `restorable` (PAST seulement), `changes` (avec la version
  précédente, y compris la 21ᵉ), `firstPublication`, `initial` (plus ancienne version de l'action et `kind` ≠
  `CREATED` : `changes` vide, `firstPublication` faux), `restoredFromDate` ; 404 si l'action n'existe pas
- [X] T013 [US1] `ActionService.restore(UUID id, UUID revisionId, int version, UUID actor)` (R-06) : verrou optimiste
  existant ; 404 si la version n'appartient pas à l'action ; 409 `REVISION_NOT_RESTORABLE` si WORKING ou ONLINE ;
  photo absente de la médiathèque (via `media.api`) → `photoId` nul et avertissement ; contenu identique à la version
  de travail → `unchanged` sans écriture ; sinon `action.saveDraft(content, actor, now)`, version `RESTORED` avec
  `restored_from_id`, `ActivityPerformed` `action.restored` (« Action « <titre> » : version du <date> restaurée »),
  vidage du cache public comme pour `save`
- [X] T014 [US1] Routes dans `content/web/ActionAdminController.java` et DTO `content/web/dto/RevisionPage.java`,
  `RevisionView.java`, `RestoreResult.java` conformes à `contracts/action-revisions-api.yaml` ; noms d'auteurs via le
  service de noms déjà utilisé par `toDto` ; aucune règle à ajouter dans `ActionAuthorizations` (déjà
  `/api/admin/actions/**` ADMIN, EDITOR) — le vérifier par T008
- [X] T015 [P] [US1] Modèles et appels dans `admin/pages/actions/actions.models.ts` et
  `admin/pages/actions/actions.service.ts` : `revisions(id, before?)`, `restore(id, revisionId, version)` (+ tests
  dans `actions.service.spec.ts` et `actions.contract.spec.ts`)
- [X] T016 [P] [US1] `admin/pages/actions/revision-summary.ts` (+ `revision-summary.spec.ts`) : mise en phrases
  françaises des `changes` (« Texte arabe du titre ajouté », « Photo remplacée », « 2 résultats ajoutés », « Mise en
  avant activée »…) ; `CREATED` → « Création de l'action » ; première publication → « Première publication » ;
  `RESTORED` → « Version du <date> restaurée » ; `initial` → « Version initiale (avant l'historique) » ; au plus 3 changements puis « et N autres modifications » ; dates
  « Aujourd'hui à HH:MM », « Hier à HH:MM », sinon « 12 oct. 2026 à 18:02 » (fuseau du navigateur)
- [X] T017 [US1] Écran `admin/pages/actions/action-history.ts` / `.html` (planches `BO-Mobile-Action-Historique` et
  `BO-PC-Action-Historique`, R-09) : mobile — en-tête blanc, bouton « Retour » vers `actions/:id`, titre
  « Historique », rappel « Action » + titre ; desktop — fil d'Ariane « Actions › <titre> », titre « Historique de
  l'action », bouton « Retour à l'édition », colonne ≤ 820 px. Frise en `<ol>` dans une carte : point de couleur
  (orange WORKING, vert ONLINE, gris PAST, jetons du thème, pas d'hexadécimal), libellé, pastille « Non publiée » /
  « En ligne », résumé, « date · auteur » (« Auteur inconnu » si nul) ; « Restaurer » sur PAST seulement, nom
  accessible « Restaurer la version « <libellé> » du <date> », zone ≥ 44 px ; « Voir les versions précédentes » si
  `hasMore` ; aide « « Restaurer » recopie une ancienne version dans la version de travail. Rien n'est publié avant
  « Publier ». » ; après restauration : message de succès (ou « Cette version est déjà la version de travail. », ou
  avertissement photo), retour à l'éditeur ; 409 → message de conflit de la 006 avec « Recharger » ; 404 → « Cette
  action n'existe plus. » et retour à la liste ; propriétés CSS logiques, extraits AR en `dir="rtl"`
- [X] T018 [US1] Route `actions/:id/history` dans `admin/app.routes.ts` (enfant de `actions`, titre « Historique de
  l'action · Backoffice C.J.D. ») ; `admin/pages/actions/actions-page.ts` / `.html` : au téléphone l'historique
  remplace la liste comme l'éditeur ; sur ordinateur il occupe toute la zone de contenu, sans la colonne de liste
  (planche PC)
- [X] T019 [US1] Lien « Historique » dans `admin/pages/actions/action-editor.html` / `.ts` : mobile dans la carte
  « Dernière modification » (à côté de « modifié par … »), desktop dans l'en-tête de l'éditeur avec l'icône
  d'historique, avant le bouton de suppression ; absent pour une action non encore créée. Si le formulaire a des
  modifications non enregistrées, `bo-confirm-dialog` « Quitter sans enregistrer ? » (« Quitter » / « Rester ») avant
  de naviguer (R-09)
- [X] T020 [P] [US1] Tests Vitest `admin/pages/actions/action-history.spec.ts` (scénarios 1 et 5 : entrées, pastilles,
  « Restaurer » absent sur WORKING / ONLINE ; nom accessible ; pagination ; messages 409 / 404 / photo ; axe sans
  violation) et ajouts à `admin/pages/actions/action-editor.spec.ts` (lien présent, garde des modifications non
  enregistrées)
- [X] T021 [US1] E2E `e2e/action-history.spec.ts`, projets mobile ET desktop : scénario de l'Independent Test (quatre
  entrées, restauration, site `/fr` et `/ar` inchangé, statut « Modifications non publiées », publication puis entrée
  « En ligne ») ; trésorier : pas d'accès à `/actions/<id>/history`

**Checkpoint** : US1 utilisable seule ; `./mvnw verify`, `npm run build && npm test` et l'E2E US1 verts.

---

## Phase 4: User Story 2 — Supprimer une action (Priority: P2, administrateur)

**Goal**: confirmation de suppression conforme aux planches ; suppression journalisée ; photos conservées.

**Independent Test**: en administrateur, ouvrir une action publiée ; « Supprimer l'action » en 390 px puis 1440 px ;
vérifier le texte ; annuler (focus rendu) puis confirmer ; l'action a disparu de la liste et du site FR / AR, la photo
est dans la médiathèque, le journal contient l'entrée ; en éditeur, pas de bouton et 403.

### Tests for User Story 2 ⚠️

- [X] T022 [P] [US2] Tests `ctest/ActionDeletionTests.java` : scénario 3 `deleteRemovesRevisionsAndLogs` (action et
  versions supprimées, `GET /api/public/actions?lang=fr|ar` sans elle, journal `action.deleted` avec le titre) ;
  scénario 4 `deleteKeepsMedia` (photo toujours dans la médiathèque, réutilisable) ; scénario 5 : rejouer le 403
  EDITOR existant de `ActionAuthorizationsTests`
- [X] T023 [P] [US2] Tests Vitest dans `admin/pages/actions/action-editor.spec.ts` (scénarios 1 et 2) : titre
  « Supprimer cette action ? » ; texte en ligne « « <titre> » disparaît du site, en français et en arabe. Ses photos
  restent dans la médiathèque. Pour la retirer sans la perdre, repassez-la plutôt en brouillon. » ; variante non en
  ligne « « <titre> » n'est pas en ligne. Ses photos restent dans la médiathèque. » ; bouton « Supprimer » < 1024 px,
  « Supprimer l'action » ≥ 1024 px avec la mention « Réservé aux administrateurs. L'action est inscrite au
  journal. » ; Annuler → rien d'envoyé, focus sur `#button-delete` ; bouton absent pour un éditeur ; axe sans violation

### Implementation for User Story 2

- [X] T024 [US2] Étendre `admin/shared/bo-confirm-dialog.ts` (+ `bo-confirm-dialog.spec.ts`) sans changer le défaut des
  écrans existants : entrée `tone = input<'default' | 'danger'>('default')` (bouton de confirmation rouge, jeton
  `error`) ; entrée `sheet = input(false)` (sous 1024 px : feuille du bas, coins supérieurs arrondis, boutons
  « Annuler » / confirmation côte à côte ; ≥ 1024 px : dialogue centré inchangé) ; bouton « Fermer » (nom accessible)
  dans l'en-tête ≥ 1024 px quand `sheet` est vrai ; focus gardé et rendu à `returnFocusId` (R-08). Tests :
  défaut inchangé pour `board-page` et `home-page`, variantes `danger` et `sheet`
- [X] T025 [US2] Confirmation dans `admin/pages/actions/action-editor.html` / `.ts` : `tone="danger"`, `sheet`, textes
  de T023 (titre de l'action en texte brut), libellé du bouton selon la largeur (« Supprimer » / « Supprimer
  l'action »), mention administrateur ≥ 1024 px ; desktop : bouton icône corbeille (nom accessible « Supprimer
  l'action ») dans l'en-tête de l'éditeur ; mobile : bouton texte rouge en bas du formulaire (existant) ; après
  suppression : message « Action supprimée. », retour à la liste en gardant l'année choisie ; erreur réseau →
  message, rien n'est considéré comme supprimé ; 404 → « Cette action n'existe plus. »
- [X] T026 [US2] E2E dans `e2e/action-history.spec.ts`, projets mobile ET desktop : Independent Test de l'US2 (texte,
  annuler et focus, confirmer, disparition liste + site FR/AR, photo dans la médiathèque, entrée au journal) ; éditeur
  sans bouton

**Checkpoint** : US1 et US2 vertes, en mobile et en desktop.

---

## Phase 5: Polish & Cross-Cutting Concerns

- [X] T027 [P] Balayage des largeurs : ajouter l'écran d'historique et l'éditeur avec la confirmation ouverte à
  `e2e/widths.spec.ts` (aucun défilement horizontal de 360 à 1920 px, SC-006)
- [X] T028 [P] Accessibilité automatisée ≥ 95 sur l'historique en mobile et desktop : ajouter la page à
  `e2e/admin-lighthouse.spec.ts` — **écart** : ce parcours ouvre une session de trésorier, qui n'a pas accès aux
  actions ; l'historique est contrôlé par axe (Vitest `action-history.spec.ts` et `verifyAccessibility` dans
  `e2e/action-history.spec.ts`, mobile et desktop, sans violation). Mesure Lighthouse de l'historique : `[À CONFIRMER]`.
- [X] T029 [P] Mettre à jour `docs/design/sources/` si T001 a relevé un changement de planche ; sinon rien
- [X] T030 Lancer `cd api && ./mvnw spotless:apply && ./mvnw verify`, `cd web && npm run build && npm test`, l'E2E
  `e2e/action-history.spec.ts` et `node --test '.claude/hooks/tests/*.test.mjs'` ; corriger jusqu'au vert
- [X] T033 [US1] Doublon enregistrement + publication non listé (`ActionService.publishedAsIs`, FR-004, R-03), tests dans
  `ActionRevisionTests` — écart relevé par T031, décision de l'utilisateur du 2026-12-23
- [X] T031 Dérouler `specs/006.2-historique-suppression-action/quickstart.md` (vérification manuelle 390 px puis
  1440 px) ; cocher les tâches ; passer la spec en « Implemented »
- [X] T032 Revues avant PR (`qualite-revues.md`) : `revue-spec`, `revue-securite`, `revue-a11y-rtl` sur le diff, puis
  `verification-maquette` (mode A, fichiers `web/` modifiés) avec les écarts R-10 ; soumettre son rapport à
  l'utilisateur avant toute correction visuelle ; corriger les points bloquants des trois autres revues

---

## Dependencies & Execution Order

- **Phase 1** → **Phase 2** → US1 et US2 (indépendantes entre elles) → **Phase 5**.
- Phase 2 : T003 avant T004 (l'entité valide le schéma) ; T004 avant T005 ; T006 et T007 dès T003-T005 écrits.
- US1 : T008-T010 (tests) avant T011-T014 (API) ; T015-T016 en parallèle de l'API (contrat fixé) ; T017 après
  T015-T016 ; T018 et T019 après T017 ; T020 avec T017-T019 ; T021 en dernier.
- US2 : T022-T023 avant T024-T025 ; T024 avant T025 ; T026 en dernier. T025 et T019 touchent tous deux
  `action-editor.*` : ne pas les mener en parallèle.

## Parallel Example: User Story 1

```text
T008 ActionRevisionSecurityTests   T009 ActionRevisionTests   T010 RevisionChangesTests
T015 actions.service / models      T016 revision-summary      (pendant T011-T014 côté API)
```

## Parallel Example: User Story 2

```text
T022 ActionDeletionTests (api)     T023 action-editor.spec (web)
```

## Implementation Strategy

1. **MVP** : Phases 1-2 puis US1 → l'historique et la restauration sont livrables seuls (la suppression de la 006
   continue de fonctionner avec son ancien texte).
2. **Incrément 2** : US2 aligne la confirmation sur les planches.
3. **Finition** : Phase 5, revues, PR.

Commits : un par tâche ou groupe cohérent, `feat(006.2): …` / `test(006.2): …`.
