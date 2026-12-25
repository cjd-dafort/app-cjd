# Tasks: Relance WhatsApp

## Phase 1: Foundational

- [x] T001 Migration `api/src/main/resources/db/migration/V022_4__due_reminders.sql`, entité `DueReminder`, `DueReminderRepository`
- [x] T002 [P] « Relance » dans `docs/glossary.md` ; jetons de la bulle WhatsApp dans `tokens.css` et `docs/design/jetons.md`

## Phase 2: User Story 1 - Relancer sans recopier (P2)

**Test indépendant** : relancer un membre arabophone, texte modifié, date sur la fiche, ligne au journal.

- [x] T003 [US1] Tests API (US1-1, US1-2, FR-004, FR-007 à FR-009) dans `DueReminderTests.java`, `DueMessagesTests.java`, `MembersAuthorizationTests.java`
- [x] T004 [US1] Textes FR et AR avec signature et moyens de paiement dans `DueMessages.java`
- [x] T005 [US1] `DueReminderService.java`, `DueReminderController.java`, activité `due.reminder.recorded` dans `ActivityCatalog.java`
- [x] T006 [US1] Relances sur la fiche et l'export (`MemberDetail.java`), effacement à l'anonymisation (`MemberService.java`)
- [x] T007 [US1] Écran `/dues/remind` : message, langue, ouverture, liste et file (US1-1 à US1-3) dans `pages/dues/reminder-page.*` avec tests
- [x] T008 [US1] « Relancer » mène à l'écran depuis `dues-page.html` et `member-detail.html` ; « Dernière relance » sur la fiche ; tests adaptés
- [x] T009 [US1] E2E mobile et ordinateur dans `web/e2e/dues-reminder.spec.ts` ; `dues.spec.ts` et `widths.spec.ts` adaptés

## Phase 3: Polish

- [x] T010 `./mvnw spotless:apply verify`, `npm run build`, `npm test`, hooks, E2E
- [ ] T011 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` ; `verification-maquette` soumise à l'utilisateur — revues faites, aucun point bloquant ; écarts de maquette en attente de décision

## Dependencies

T001 → T005 → T006, T007 → T008 → T009. T004 avant T005.
