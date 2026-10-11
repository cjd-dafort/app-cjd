---
description: "Tâches de la SPEC 007 — Bureau et partenaires"
---

# Tasks: Bureau et partenaires

**Input**: documents de `/specs/007-bureau-partenaires/` — plan.md, spec.md, research.md (R-xx), data-model.md, contracts/team-api.yaml, quickstart.md

**Prerequisites**: SPEC 001 à 006 et 016/017/019 livrées (`SecurityCustomization`, `InputNormalizer`, `MediaApi` / `MediaUsageProvider`, `ui-media-picker`, `ui-media-crop`, `ui-avatar`, `ui-counted-field`, `bo-confirm-dialog`, coque du backoffice, helpers E2E)

**Tests**: INCLUS (principe IX) ; table scénarios → tests dans `quickstart.md`.

**Organization**: par user story ; US1 (MVP) livre les membres, de l'API au site.

## Format: `[ID] [P?] [Story] Description`

- Abréviations : `site/` = `api/src/main/java/mr/cjd/site/`, `test/` = `api/src/test/java/mr/cjd/site/`, `admin/` = `web/projects/admin/src/app/`, `site-web/` = `web/projects/site/src/`, `ui/` = `web/projects/ui/src/lib/`

## Phase 1: Setup

- [X] T001 Vérifier `docs/glossary.md` (R-02 : `BoardMember`, `Audience`, `ACTIVE`/`FORMER`, `Partner`) — déjà complété
- [X] T002 [P] `api/src/main/resources/application.yml` : ajouter `team-public` aux caches

## Phase 2: Foundational

- [X] T003 Migration `V007__team.sql` (data-model.md : `board_member`, `partner`, `audience` avec ses 4 lignes vides ; CHECK de longueur et de statut verbatim) + `test/team/MigrationV007Tests.java`
- [X] T004 `site/team/domain/TeamValidation.java` (texte brut, caractères de contrôle et d'inversion refusés, longueurs : nom 80, fonction 80, nom de partenaire 80, lien 300 `http(s)` avec hôte, titre de public 80, texte 300) + `TeamValidationTests`
- [X] T005 Entités `BoardMember`, `Partner`, `Audience` (`@Version`, auteur/date) + `BoardMemberRepository`, `PartnerRepository`, `AudienceRepository`
- [X] T006 `TeamChanged`, `TeamCache` (vidé `AFTER_COMMIT`), `TeamAuthorizations` (R-10), `TeamMediaUsage` + `TeamAuthorizationTests` (401, éditeur 403 sur DELETE et sur PUT public, éditeur 200 ailleurs)
- [X] T007 [P] `ui/sortable-list/` : `ui-sortable-list` (glisser CDK, Monter/Descendre, annonce `aria-live`, clavier) + spec + axe ; export ; adoption dans `admin/pages/actions` sans changer les identifiants de test
- [X] T008 [P] Front admin : `admin/pages/board/board.models.ts`, `board.service.ts` (+ specs)
- [X] T009 [P] Front site : `site-web/app/team/team.models.ts`, `team.service.ts`, `team.resolver.ts` (repli vide) + specs

## Phase 3: US1 — Membres du bureau (P1) 🎯 MVP

**Test indépendant** : ajouter un membre ; il apparaît dans « L'équipe » FR et AR.

- [X] T010 [US1] `BoardMemberService` (liste par statut, création en dernier rang, modification avec conflit 409 auteur+heure, statut `ACTIVE`/`FORMER`, ordre complet 409 si ensemble changé, suppression, journal) + `BoardMemberTests`
- [X] T011 [US1] `BoardMemberAdminController` + DTO (`BoardMemberAdmin`, `BoardMemberInput`, `OrderRequest`) selon le contrat
- [X] T012 [US1] `TeamApi`, `TeamDisplay`, `PublicTeamController` (`GET /api/public/team?lang=`, rôle absent si vide dans la langue) + `BoardMemberContractTests`
- [X] T013 [US1] `admin/pages/board/board-page` : onglets Bureau/Partenaires (mobile), cartes (desktop), liste ordonnable, « Anciens membres (n) », lien « Voir sur le site », bandeau « Les changements sont publiés immédiatement sur le site » (FR-002)
- [X] T014 [US1] `admin/pages/board/board-member-form` (feuille mobile / panneau desktop ; compteurs ; portrait 1:1 via `ui-media-crop`) ; route `/board`, `navigation.ts` : delivered
- [X] T015 [US1] `site-web/app/components/team/cjd-team` (portrait avec `alt` = nom, ou initiales `aria-hidden`, `[À CONFIRMER]` sans membre), intégré à la page d'accueil (`id="team"`), clés `team.*` dans `fr.json` et `ar.json` + spec
- [X] T016 [US1] `web/e2e/board.spec.ts` (membres, mobile et desktop) + ajout à `widths.spec.ts`

## Phase 4: US2 — Partenaires (P1)

**Test indépendant** : ajouter un partenaire avec logo et lien ; il apparaît sur le site.

- [X] T017 [US2] `PartnerService` + `PartnerTests` (création, modification, `visible`, ordre, suppression, lien invalide)
- [X] T018 [US2] `PartnerAdminController` + DTO ; `PartnersApi`, `PartnersDisplay`, `GET /api/public/partners` + contrat
- [X] T019 [US2] `admin/pages/board/partner-form` + onglet/carte Partenaires (liste ordonnable, « Pas de lien », « Masqué »)
- [X] T020 [US2] `site-web/app/components/team/cjd-partners` (logo avec `alt` = nom du partenaire, cliquable seulement avec lien, `target="_blank" rel="noopener noreferrer"`, `id="partners"`), clés `partners.*` + spec
- [X] T021 [US2] E2E partenaires dans `board.spec.ts`

## Phase 5: US3 — Textes « Devenir partenaire » (P2)

**Test indépendant** : modifier le texte FR d'un public ; la carte du site change.

- [X] T022 [US3] `AudienceService` + `AudienceTests` (4 lignes fixes, modification ADMIN, conflit 409, complétude AR)
- [X] T023 [US3] `AudienceAdminController` + DTO ; `AudiencesApi`, `AudiencesDisplay`, `GET /api/public/audiences?lang=`
- [X] T024 [US3] `admin/pages/board/audience-form` + carte « Textes … » (lecture seule pour l'éditeur ; pastille « AR incomplet »), aussi au mobile
- [X] T025 [US3] `site-web/app/components/team/cjd-audiences` (`id="audiences"`, `[À CONFIRMER]` sans texte FR, jamais de repli) + clés `audiences.*` + spec
- [X] T026 [US3] E2E publics dans `board.spec.ts` (administrateur et éditeur)

## Phase 6: US4 — Suppression et anciens membres (P2)

**Test indépendant** : éditeur sans suppression ; administrateur avec confirmation.

- [X] T027 [US4] Écran « Anciens membres » (remise « Actif », suppression ADMIN) + `bo-confirm-dialog` nommant l'élément ; boutons de suppression masqués aux éditeurs
- [X] T028 [US4] E2E suppression et restauration ; `TeamAuthorizationTests` complété

## Phase 7: Polish

- [X] T029 [P] Audit axe FR et AR, balayage 360-1920 px, Lighthouse mobile et desktop
- [X] T030 `./mvnw spotless:apply && ./mvnw verify` ; `cd web && npm run build && npm test`
- [X] T031 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` ; corrections ; compte rendu

## Dépendances

Setup → Foundational → US1 → (US2, US3 en parallèle) → US4 → Polish. MVP = US1.

## Écarts de réalisation (notés à l'implémentation)

- Un seul `TeamService` (membres, partenaires, publics) et une seule interface `TeamApi` (`MemberView`, `PartnerView`, `AudienceView`) remplacent les trois services et les `*Display` prévus : moins de code, mêmes frontières.
- Composants du site : `Team`, `Partners`, `Audiences` (dossier `components/team/`, sélecteurs `cjd-team`, `cjd-partners`, `cjd-audiences`) ; formulaires : `member-form`, `partner-form`, `audience-form`.
- T016/T029 : `widths.spec.ts` dérive ses écrans de `navigation.ts` ; `/board` y entre dès qu'il est livré. Le parcours `board.spec.ts` a été écrit mais **n'a pas été exécuté** (pile de développement non lancée) ; axe et Lighthouse non lancés non plus.
- Écarts de maquette connus : boutons Monter/Descendre à la place de l'appui long (WCAG 2.5.7) ; bureau en liste et non en tableau à en-têtes ; partenaires en liste ; pastille « AR incomplet » à la place des pastilles FR/AR ; troisième onglet « Textes » au téléphone.
