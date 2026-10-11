---

description: "Tâches de la SPEC 006 — Actions"
---

# Tasks: Actions

**Input**: documents de `/specs/006-actions/` — plan.md, spec.md, research.md (R-xx), data-model.md, contracts/actions-api.yaml, quickstart.md

**Prerequisites**: SPEC 001 à 005 et 016/017/019 livrées (`PublishableContent`, `BilingualText`, `InputNormalizer`, `PreviewToken` à finalité, `MediaApi` / `MediaUsageProvider`, `bo-publish-bar`, `bo-publication-header`, `bo-confirm-dialog`, `ui-counted-field`, `ui-media-picker`, coque du backoffice, helpers E2E)

**Tests**: INCLUS (principe IX) ; table scénarios → tests dans `quickstart.md`.

**Organization**: par user story ; US1 (MVP) livre création, cycle de publication et affichage sur le site.

## Format: `[ID] [P?] [Story] Description`

- Abréviations : `site/` = `api/src/main/java/mr/cjd/site/`, `test/` = `api/src/test/java/mr/cjd/site/`, `admin/` = `web/projects/admin/src/app/`, `site-web/` = `web/projects/site/src/`, `ui/` = `web/projects/ui/src/lib/`

## Phase 1: Setup

- [X] T001 Compléter `docs/glossary.md` (R-02 : `shortNote`, `place`, `SchoolYear`, `featured`, `position`, `unpublish`, `ActionResult`, `date`)
- [X] T002 [P] `api/src/main/resources/application.yml` : ajouter `actions-public` aux caches

## Phase 2: Foundational

- [X] T003 Migration `V006__actions.sql` (data-model.md : `action`, `action_result`, contraintes, index unique partiel `featured`) + `test/content/MigrationV006Tests.java` (CHECK admis ≤ total, titre AR obligatoire hors DRAFT, une seule mise en avant par année)
- [X] T004 `site/content/domain/SchoolYear.java` + `SchoolYearTests` (31 août / 1er septembre, intervalle 2024..courante, libellé)
- [X] T005 Records `ActionResult`, `ActionContent` (`empty`, `emptyArFields`, `arCompleteness`) + `ActionContentTests`
- [X] T006 Entité `Action` (`create`, `saveDraft`, `publish`, `unpublish`, `groupYear`, résultats publiés en `@OneToMany` `action_result` ordonnés) + `ActionRepository` + `ActionTests` (transitions)
- [X] T007 `ActionValidation` (R-11) + `ActionValidationTests`
- [X] T008 `PreviewToken` : finalité par action (`ACTION_PREFIX`, `forAction(id)`) + test (jeton d'une action refusé pour une autre et pour l'accroche)
- [X] T009 `ActionService` (liste, lecture, création, enregistrement, publication avec mise en avant unique et position, dépublication, suppression, ordre, aperçu, conflit 409 relu en base, journal), `ActionsChanged`, `ActionsCache`, `ActionAuthorizations` (ADMIN+EDITOR, DELETE ADMIN), `ActionMediaUsage`
- [X] T010 API publique `ActionsApi`, `ActionsDisplay` (filtré par langue, aperçu par action), `PublicActionsController`
- [X] T011 API d'administration `ActionAdminController` + DTO (contrat)
- [X] T012 Tests d'intégration : `ActionAuthorizationsTests` (401, éditeur 403 sur DELETE même avec corps invalide, éditeur 200 ailleurs), `ActionContractTests`
- [X] T013 [P] `ui/segmented-tabs/` : `ui-segmented-tabs` (tablist, tabindex itinérant, flèches selon `dir`, Début/Fin, contenu projeté) + spec + axe ; export ; adoption dans `admin/pages/home-page` et `admin/pages/findings` sans changer leurs identifiants de test
- [X] T014 [P] Front admin : `admin/pages/actions/actions.models.ts`, `actions.service.ts`, `school-year.ts` (+ specs, contrat)
- [X] T015 [P] Front site : `site-web/app/actions/actions.models.ts`, `actions.service.ts` (transfert SSR sauf aperçu), `actions.resolver.ts` (repli vide) + specs

## Phase 3: US1 — Créer et publier (P1) 🎯 MVP

- [X] T016 [US1] Tests API `ActionPublicationTests` (créer, enregistrer sans toucher le site, publier → site, 422 manques, brouillon invisible), `ActionPreviewTests`, `ActionCacheTests`, `ActionAuditTests`, `ActionConcurrencyTests`
- [X] T017 [US1] Écran `admin/pages/actions/action-editor` : photo (`ui-media-picker`, emplacement ACTION), date + année préremplie, onglets FR/AR (mobile) ou colonnes (desktop), `ui-counted-field`, mise en avant, `bo-publication-header`, `bo-publish-bar`, erreurs sous les champs, conflit (« Cette action a été modifiée par … à hh:mm. Recharger ? »)
- [X] T018 [US1] Écran `admin/pages/actions/actions-page` (liste, colonne gauche desktop / plein écran mobile, « Nouvelle action ») ; routes `actions`, `actions/new`, `actions/:id` ; navigation `delivered: true`
- [X] T019 [US1] Bloc `site-web/app/components/actions` (`cjd-actions`, `id="actions"`) : titre, onglets d'années, cartes, repère sans action ; branchement `home.ts` (bandeau d'aperçu) et `app.routes.ts` ; clés `actions.*` FR et AR
- [X] T020 [US1] Tests Vitest : `action-editor.spec.ts`, `actions-page.spec.ts`, `cjd-actions.spec.ts` (+ axe, deux largeurs)

## Phase 4: US2 — Ordonner et mettre en avant (P2)

- [X] T021 [US2] Tests API `ActionOrderTests`, `ActionFeaturedTests`
- [X] T022 [US2] Liste : glisser-déposer CDK + Monter / Descendre + annonce `aria-live` + rétablissement en cas d'échec ; message « … n'est plus mise en avant » après publication
- [X] T023 [US2] Site : carte mise en avant en premier, grand format

## Phase 5: US3 — Résultats chiffrés (P2)

- [X] T024 [US3] Éditeur : ajout / suppression / déplacement de résultats (≤ 4, « 4 maximum »), erreur admis > total ; site : `dl` des résultats, mention courte à défaut

## Phase 6: US4 — Traductions (P1)

- [X] T025 [US4] Pastille « AR incomplet » dans la liste, « n / m champs » / « Complet », champ AR vide surligné avec message, avertissement à la publication (confirmation)

## Phase 7: US5 — Dépublier, supprimer (P2)

- [X] T026 [US5] Éditeur : « Dépublier » (si publiée), « Supprimer l'action » (admin, `bo-confirm-dialog`) ; retour à la liste

## Phase 8: US6 — Retrouver ses actions (P2)

- [X] T027 [US6] Liste : groupes par année avec compteur, filtre de statut, recherche, auteur et date

## Phase 9: Polish

- [X] T028 E2E `web/e2e/actions.spec.ts` (mobile et desktop : créer, publier, voir sur le site FR/AR, réordonner, dépublier) + `widths.spec.ts`
- [X] T029 `./mvnw spotless:apply verify` ; `npm run format && npm run build && npm test` ; corriger jusqu'au vert
- [ ] T030 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` ; corrections ; PR
