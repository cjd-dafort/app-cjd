# Tasks: Ajouter ou modifier un membre du bureau (SPEC 007.1)

## Phase 1: Setup

- [x] T001 Compléter `docs/glossary.md` (fiche du registre liée : `registryLink`, `registry_member_id`)

## Phase 2: US1 — API (P1)

- [ ] T002 [US1] Tests `BoardMemberRegistryLinkTests` (lien, retrait, éditeur, 403, 422, anonymisation, suppression, site
  public), `BoardMemberTests` (statut dans le formulaire), `TeamContractTests`
- [ ] T003 [US1] Migration `V022_3__board_member_registry_link.sql`
- [ ] T004 [US1] `MemberDirectory.lockIdentified` et son test
- [ ] T005 [US1] `BoardMember`, `TeamService`, `BoardMemberRepository`, `RegistryLinkListener`, contrôleur et DTO

## Phase 3: US1 — Écrans (P1)

- [ ] T006 [P] [US1] `ui` : `media-picker` `variant="portrait"` et son test
- [ ] T007 [US1] `registry-link.ts` et son test (recherche, choix, retrait, phrase de l'éditeur)
- [ ] T008 [US1] `member-page.{ts,html,spec.ts}` : champs, statut, aperçu, suppression, conflit ; supprimer
  `member-form.ts` ; routes
- [ ] T009 [US1] `former-page.ts` et son test ; `board-page` (liens) et son test
- [ ] T010 [US1] `web/e2e/board-member.spec.ts`, `board.spec.ts`, `widths.spec.ts`

## Phase 4: Vérifications

- [ ] T011 `./mvnw spotless:apply verify`, `npm run build`, `npm test`, garde-fous, Playwright
- [ ] T012 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` ; rapport `verification-maquette`

## Dependencies

T003 et T004 avant T005 ; T005 avant T008 ; T006 et T007 avant T008 ; T008 et T009 avant T010.

## Analyse (speckit-analyze, 2026-12-24)

FR-001..007 et les cinq scénarios ont au moins une tâche et un test ; aucun conflit avec la constitution ; aucune tâche
sans exigence.
