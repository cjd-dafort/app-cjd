# Tasks: Ajouter ou modifier un partenaire (SPEC 007.2)

## Phase 1: Setup

- [x] T001 Compléter `docs/glossary.md` (financement d'un partenaire : `PartnerFundings`, `funding`)

## Phase 2: US1 — Gérer un logo partenaire (P1)

- [x] T002 [US1] Tests `api/src/test/java/mr/cjd/site/team/PartnerFundingTests.java` : note (administrateur,
  éditeur), 401/403, suppression (nom conservé, rattachement retiré), subvention d'un partenaire masqué modifiable
- [x] T003 [US1] `team/api/PartnerFundings.java`, `TeamService`, `PartnerAdminController`,
  `dto/PartnerAdmin`
- [x] T004 [US1] `reports/infra/PartnerGrants.java`, `GrantRepository`, `GrantService` (rattachement inchangé)
- [x] T005 [P] [US1] `ui/src/lib/switch/` (test Vitest et axe), export
- [x] T006 [P] [US1] `ui` : `media-picker` `variant="logo"` et son test
- [x] T007 [US1] `admin/pages/board/partner-page.{ts,html,spec.ts}` ; supprimer `partner-form.ts` ; routes ;
  `board-page` (liens, onglet d'après le fragment, message de retour)
- [x] T008 [US1] `admin/pages/reports/grant-form` : option du partenaire masqué, et son test
- [x] T009 [US1] `web/e2e/partner.spec.ts` (mobile et desktop)

## Phase 3: US2 — Textes « Devenir partenaire » au téléphone (P2)

- [x] T010 [US2] `board-page` (ligne tactile, feuille), `audience-form` (« Annuler ») et tests
- [x] T011 [US2] `web/e2e/board.spec.ts` adapté

## Phase 4: Vérifications

- [x] T012 `./mvnw spotless:apply verify`, `npm run build`, `npm test`, garde-fous, Playwright, `web/e2e/widths`

## Phase 5: Corrections des revues

- [x] T013 Migration `V022_2`, violation rendue sur `partnerId`, tests (`MigrationV022_2Tests`, `PartnerFundingTests`)
- [x] T014 Accessibilité : contour de la bascule, message de retour annoncé, erreur du logo liée, `aria-disabled`,
  focus après suppression refusée et « Recharger », champ du lien
- [x] T015 Tests : nouveau logo enregistré, partenaire introuvable, `widths` ; contrat et glossaire

## Dependencies

T003 avant T004 ; T003, T005, T006 avant T007 ; US2 indépendante d'US1.

## Analyse (speckit-analyze, 2026-12-24)

FR-001..006 et les six scénarios ont au moins une tâche et un test ; aucun conflit avec la constitution ; aucune
tâche sans exigence.

## Résultats (2026-12-24)

- `./mvnw spotless:apply verify` avec `TZ=Africa/Nouakchott` : 1246 tests, 0 échec. Sans ce fuseau, entre minuit et
  1 h (heure de la machine, UTC+1), 49 échecs et 3 erreurs, dont le contrat partenaire corrigé ici ; les autres
  concernent les cotisations et les rapports (dates « dans le futur »).
- `npm run build`, `npm test` (228, 601, 205 tests), garde-fous (20) : verts.
- Playwright : `partner` et `board` verts en mobile et desktop ; `dashboard` vert au second passage (un échec desktop
  au premier, message non lu restant) ; `widths` vert (la liste balayée ne contient pas `/board`).

Après les corrections des revues : `verify` (même fuseau) 1249 tests, 0 échec ; `npm run build` et `npm test`
(228, 604, 205 tests) verts ; Playwright `partner`, `board` et `widths` (qui balaie maintenant `/board#partners` et
`/board/partners/new`) verts. `dashboard` « nouveau message » échoue en mobile et desktop à cette exécution (message
resté non lu), sur un écran que la branche ne touche pas.
