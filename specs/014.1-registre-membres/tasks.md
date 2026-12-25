# Tasks: Registre des membres et fiche

## Phase 1: Setup

- [X] T001 Ajouter `org.dhatim:fastexcel` dans `api/pom.xml`
- [X] T002 [P] Ajouter « Registre », « Export du registre » à `docs/glossary.md`

## Phase 2: Foundational

- [X] T003 Format `CJD-NNNN` partagé dans `api/src/main/java/mr/cjd/site/common/MemberNumbers.java`, repris par `MembershipCard`

## Phase 3: User Story 1 - Tenir le registre (P1)

**Test indépendant** : ajouter un membre, le retrouver par son téléphone, l'encaisser depuis sa fiche.

- [X] T004 [US1] Tests API (US1-1, US1-2, US1-4, doublon, 401/403, injection de formule) dans `api/src/test/java/mr/cjd/site/members/MemberRegistrySearchTests.java` et `MembersAuthorizationTests.java`
- [X] T005 [US1] `memberNumber` et filtres `q`, `status`, `category` dans `members/domain/MemberSearch.java`, `web/MemberController.java`, DTO
- [X] T006 [US1] Export `.xlsx` ADMIN journalisé dans `members/domain/MemberRegistryExport.java`, `infra/MembersAuthorizations.java`
- [X] T007 [US1] « Doublon possible » dans `members/domain/MemberService.java`
- [X] T008 [US1] Entrée « Membres » et routes imbriquées dans `web/projects/admin/src/app/layout/navigation.ts` et `app.routes.ts`
- [X] T009 [US1] Liste maître-détail (recherche, filtres, effectifs, export) dans `pages/members/members-page.*` et tests
- [X] T010 [US1] Fiche (résumé, Encaisser/Relancer, formulaire intégré avec statut) dans `pages/members/member-detail.*`, `member-form.*` et tests
- [X] T011 [US1] E2E mobile et PC dans `web/e2e/members.spec.ts` ; adapter `web/e2e/dues.spec.ts`

## Phase 4: Polish

- [X] T012 `./mvnw spotless:apply verify`, `npm run build`, `npm test`, hooks, E2E ; captures comparées aux planches
- [X] T013 Alignement sur les planches BO-*-Registre et BO-Mobile-Membre : liste, fiche, formulaire, entrée de menu et onglet marqués sur les sous-pages, avec tests

## Dependencies

T001, T003 → T005, T006 → T009, T010 → T011. T002 et T008 sont indépendants.
