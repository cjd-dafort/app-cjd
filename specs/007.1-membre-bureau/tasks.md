# Tasks: Ajouter ou modifier un membre du bureau (SPEC 007.1)

## Phase 1: Setup

- [x] T001 Compléter `docs/glossary.md` (fiche du registre liée : `registryLink`, `registry_member_id`)

## Phase 2: US1 — API (P1)

- [x] T002 [US1] Tests `BoardMemberRegistryLinkTests` (lien, retrait, éditeur, 403, 422, anonymisation, suppression, site
  public), `BoardMemberTests` (statut dans le formulaire), `TeamContractTests`
- [x] T003 [US1] Migration `V022_3__board_member_registry_link.sql`
- [x] T004 [US1] `MemberDirectory.lockIdentified` et son test
- [x] T005 [US1] `BoardMember`, `TeamService`, `BoardMemberRepository`, `RegistryLinkListener`, contrôleur et DTO

## Phase 3: US1 — Écrans (P1)

- [x] T006 [P] [US1] `ui` : `media-picker` `variant="portrait"` et son test
- [x] T007 [US1] `registry-link.ts` et son test (recherche, choix, retrait, phrase de l'éditeur)
- [x] T008 [US1] `member-page.{ts,html,spec.ts}` : champs, statut, aperçu, suppression, conflit ; supprimer
  `member-form.ts` ; routes
- [x] T009 [US1] `former-page.ts` et son test ; `board-page` (liens) et son test
- [x] T010 [US1] `web/e2e/board-member.spec.ts`, `board.spec.ts`, `widths.spec.ts`

## Phase 4: Vérifications

- [ ] T011 `./mvnw spotless:apply verify`, `npm run build`, `npm test`, garde-fous, Playwright
- [ ] T012 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` ; rapport `verification-maquette`

## Dependencies

T003 et T004 avant T005 ; T005 avant T008 ; T006 et T007 avant T008 ; T008 et T009 avant T010.

## Analyse (speckit-analyze, 2026-12-24)

FR-001..007 et les cinq scénarios ont au moins une tâche et un test ; aucun conflit avec la constitution ; aucune tâche
sans exigence.

## Résultats (2026-12-24)

- Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` : aucun point bloquant ; remarques utiles corrigées.
- Avant ces corrections : tests d'API ciblés (31) et tests Vitest du bureau (39) verts. Après : compilation de l'API et
  de ses tests, contrôle de types du backoffice.
- Non faits : suite d'API complète (interrompue, disque plein), `npm run build`, `npm test` complet, garde-fous,
  Playwright, rapport `verification-maquette`. T011 et T012 restent ouvertes ; la recette locale est faite par
  l'utilisateur.
