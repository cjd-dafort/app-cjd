# Tasks: Publier la transparence

Conception : [plan.md](plan.md), [research.md](research.md), [contracts/transparency-api.md](contracts/transparency-api.md).
« USn-m » désigne le scénario m de la User Story n. `test:` = `api/src/test/java/mr/cjd/site/reports/`,
`api:` = `api/src/main/java/mr/cjd/site/reports/`, `bo:` = `web/projects/admin/src/app/pages/reports/`.

## Phase 1: Foundational

- [x] T001 [P] Termes dans `docs/glossary.md` : exercice clôturé (`closed`), empreinte des chiffres (`figuresToken`)
- [x] T002 Aides de test sur un exercice clôturé dans `test:ReportsIntegrationTest.java` ; tests existants qui publient l'exercice en cours adaptés (`test:TransparencyPublishTests`, `test:PublicTransparency*Tests`, `test:ReportsAuthorizationTests`, `publicsite/SitemapTransparencyTests`)

## Phase 2: User Story 1 - Vérifier puis publier le bilan (P1)

- [x] T003 [US1] Tests API dans `test:TransparencyPublishTests.java` : US1-5, US1-7, exercice en cours refusé et dépubliable, exercice vide, textes FR manquants nommés, empreinte absente, publications simultanées, trésorier et éditeur 403, sans session 401
- [x] T004 [US1] `closed`, `figuresToken`, `YEAR_OPEN`, `FIGURES_CHANGED` dans `api:domain/TransparencyService.java`, `api:domain/TransparencySnapshot.java`, `api:web/TransparencyAdminController.java`, `api:web/dto/TransparencyDtos.java`
- [x] T005 [US1] Modèles et appels dans `bo:reports.models.ts`, `bo:reports.service.ts`, `bo:reports.testing.ts`
- [x] T006 [US1] Écran d'après les planches dans `bo:transparency-editor.{ts,html,spec.ts}` : US1-1 à US1-8, exercice plus ancien que celui en ligne, double clic, réseau coupé, axe
- [x] T007 [US1] « Republier » ouvre l'écran dans `bo:transparency-card.{ts,spec.ts}` ; titre de la route dans `app.routes.ts`

## Phase 3: User Story 2 - Choisir les bailleurs cités (P2)

- [x] T008 [US2] Tests API dans `test:TransparencyPublishTests.java` et `test:PublicTransparencyPrivacyTests.java` : US2-2, US2-4
- [x] T009 [US2] Cases à cocher et rappel dans `bo:transparency-editor.{html,ts,spec.ts}` : US2-1 à US2-4

## Phase 4: User Story 3 - Régler et retirer la synthèse (P3)

- [x] T010 [US3] Onglets « Postes » et « Textes », aperçu, dépublication confirmée dans `bo:transparency-editor.{html,ts,spec.ts}` : US3-1 à US3-3

## Phase 5: Polish

- [x] T011 E2E mobile et ordinateur des trois récits dans `web/e2e/transparency.spec.ts` ; `captures-015.spec.ts` et `widths.spec.ts` (360 à 1920 px, sans défilement de page à 1180 × 760) adaptés (US2, bailleur décoché : couvert par les tests API et Vitest)
- [x] T012 `./mvnw spotless:apply verify`, `npm run build`, `npm test`, hooks, E2E
- [x] T013 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` ; `verification-maquette` soumise à l'utilisateur

## Dependencies

T002 → T003 → T004 → T005 → T006 → T007 ; T006 → T009, T010 ; puis T011 → T012 → T013.
