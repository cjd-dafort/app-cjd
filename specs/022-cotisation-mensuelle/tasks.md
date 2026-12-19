---
description: "Tâches de la SPEC 022 — Cotisation mensuelle"
---

# Tasks: Cotisation mensuelle

**Input**: `specs/022-cotisation-mensuelle/` — plan.md, spec.md, research.md, data-model.md, contracts/dues-api.md, quickstart.md
**Tests**: obligatoires (constitution IX : chaque scénario d'acceptation devient un test). Dans chaque story, écrire les tests d'abord et vérifier qu'ils échouent.
**Organisation**: par user story. Ordre du plan : US3 → US4 → US2 → US1 → US5, car l'encaissement et le suivi ont besoin des montants et des membres. US1 à US4 sont toutes P1.

## Format : `[ID] [P?] [Story] Description`

- **[P]** : parallélisable (fichiers différents, aucune dépendance en cours)
- Racines abrégées : `MAIN` = `api/src/main/java/mr/cjd/site`, `TEST` = `api/src/test/java/mr/cjd/site`, `ADMIN` = `web/projects/admin/src/app/pages`, `UI` = `web/projects/ui/src/lib`

---

## Phase 1: Setup

- [X] T001 Relire dans l'artifact distant les six planches `BO-Mobile/PC-Cotisations`, `-Encaissement`, `-Bareme` et noter tout écart avec la copie du 2026-12-15 dans `specs/022-cotisation-mensuelle/research.md` (R-11)
- [X] T002 [P] Déplacer `MAIN/cards/infra/CardText.java` et `CardFonts.java` vers `MAIN/common/PrintText.java` et `PrintFonts.java` (publics), adapter `CardRenderer.java` ; `TEST/cards/infra/CardRenderingTests.java` et `ModulesTests` restent verts

---

## Phase 2: Foundational (bloquant pour toutes les stories)

- [X] T003 Test `TEST/migration/MigrationV022Tests.java` (échoue d'abord) : encaissé par exercice identique avant et après ; montant copié dans les quatre catégories ; paiement partiel, excédent au-delà d'août, paiement annulé, `custom_amount = 0`, mensualité particulière, adhésion en cours d'exercice, exercice sans barème (part non imputée), membre sans catégorie ; paiement sans parts inséré après la migration (API N-1)
- [X] T004 Migration `api/src/main/resources/db/migration/V022__monthly_due_amounts.sql` selon data-model.md : `due_scale_amount` (`amount` > 0), `due_month` (`month` 0 à 11 ; `amount` ≥ 0, « 0 seulement si `origin = 'EXEMPT'` ; pour `EXEMPT`, la part déjà versée » ; `origin` `SCALE`, `CUSTOM`, `EXEMPT` ; `category` NULL permis), `due_payment_month` (`amount` > 0), `due_receipt` (`payment_id` unique, `fiscal_year` et `number` uniques ensemble), `income_receipt_counter` (`last_number` ≥ 1), `member.preferred_language` (NOT NULL DEFAULT `'FR'`, `FR` ou `AR`), `member.exempt_since` et `exempt_reason` (500 au plus, renseignés ensemble), `due_payment.note` (500 au plus) ; reprise R-10 ; ne rien supprimer ni renommer
- [X] T005 [P] Lot `api/src/main/resources/db/demo/V022_1__monthly_due_amounts.sql` : montants par catégorie, parts des paiements et adhésion au début de l'exercice pour les seules lignes `[DÉMO]` ; mettre à jour `TEST/demo/DemoDataTests.java`
- [X] T006 [P] Entités et repositories `DueScaleAmount`, `DueMonth`, `DuePaymentMonth` dans `MAIN/members/domain/` et `MAIN/members/infra/` ; `NOT_OWED` dans `MonthState.java` ; champs langue et exemption dans `Member.java`, note dans `DuePayment.java`
- [X] T007 Tests unitaires `TEST/members/domain/DueCalculatorTests.java` à horloge fixe (remplacent `DueLineTests.java`) : ordre de résolution R-01, les six états, les cinq statuts, mois échu au lendemain du délai, mois payé d'avance avec un trou (US1-4, US1-5), adhésion et départ en cours d'exercice, part non imputée ; exemption limitée à l'exercice de la pose et aux suivants, paiement sans parts compté dès la lecture
- [ ] T008 `MAIN/members/domain/DueCalculator.java` (pur : membre, barème, mois figés, parts actives, date → ligne de 12 mois `{state, due, paid, remaining}`) ; `DueService` l'utilise et ne garde que suivi, export et historique ; DTO de suivi conformes au contrat (`scale.amounts`, `missingCategory`, `unallocated`) dans `MAIN/members/web/dto/DueDtos.java` ; **pont temporaire** : l'ancien `setScale` écrit le même montant dans les quatre catégories, pour que le suivi reste juste avant T013 ; donner une catégorie aux membres créés par `MembersIntegrationTest`, `TEST/cards/CardsIntegrationTest.java`, `TEST/reports/DuesSummaryTests.java` et `web/e2e/cards-*.spec.ts`
- [ ] T009 `MAIN/members/domain/DueFreezer.java` (R-02) : figer les mois échus au montant connu avec le délai en vigueur, supprimer les gels de mois non échus sans paiement actif, écrire les parts non imputées avant toute écriture sur la cotisation du membre, y compris dans l'ancien `pay` jusqu'à T029 ; test `TEST/members/DueFreezerTests.java`
- [ ] T010 Adapter `ADMIN/dues/dues.models.ts`, `dues.service.ts`, `dues.testing.ts` et `dues-page` au nouveau contrat de suivi, sans changer l'écran ; tests Vitest verts

**Checkpoint** : données reprises, suivi identique à l'écran pour un montant unique, `./mvnw verify` et `npm test` verts.

---

## Phase 3: User Story 3 — Définir le barème par catégorie (P1) 🎯 MVP

**Goal** : un montant par catégorie, sans effet sur les mois déjà dus, et une correction d'erreur volontaire.
**Independent Test** : 500 MRU pour « Membre actif », 200 MRU pour « Étudiant » : un étudiant doit 200 MRU par mois échu, un membre actif 500 MRU.

- [ ] T011 [P] [US3] Tests `TEST/members/DueScaleTests.java` : US3-1 à US3-5 (première saisie sur tout l'exercice, changement limité aux mois à venir impayés, catégorie vide = « Montant à confirmer »), montant entier > 0, délai 0 à 30, version périmée 409, autre exercice intact, `due_scale.amount` toujours écrite ; 400 pour un barème sans aucun montant ou un montant vidé
- [ ] T012 [P] [US3] Tests `TEST/members/DueScaleCorrectionTests.java` : US3-6 et US3-7, aperçu égal au résultat, mois payés ou partiels intacts (SC-005), mensualité particulière et exemption non touchées, paiement annulé puis correction, motif au journal, 409 si la version a changé
- [ ] T013 [US3] `MAIN/members/domain/DueScaleService.java` : lecture, modification (gel d'abord), aperçu et correction (R-03), verrou sur `due_scale`, journal `due.scale.updated` et `due.scale.corrected`
- [ ] T014 [US3] `MAIN/members/web/DueScaleController.java` : `GET` et `PUT /scales/{fiscalYear}`, `GET` et `POST /scales/{fiscalYear}/correction` ; correction réservée à ADMIN dans `MAIN/members/infra/MembersAuthorizations.java` ; 401 et 403 (éditeur et trésorier) dans `TEST/members/MembersAuthorizationTests.java`
- [ ] T015 [P] [US3] Page `ADMIN/dues/scale-page.ts|html|spec.ts`, route `/dues/scale` (ADMIN) dans `web/projects/admin/src/app/app.routes.ts` : exercice, périodicité « Mensuelle », quatre montants, délai, avertissement sur les mois à venir, repère `[À CONFIRMER]` ; supprimer `scale-dialog.ts|html`
- [ ] T016 [US3] Boîte `ADMIN/dues/scale-correction-dialog.ts|html|spec.ts` : catégorie, bon montant, motif obligatoire, aperçu du nombre de membres et de mois, confirmation ; ouverte par « Corriger une erreur »
- [ ] T017 [US3] E2E `web/e2e/dues-scale.spec.ts` (mobile et desktop, balayage 360 à 1920 px) : fixer, changer, corriger ; trésorier sans modification ; adapter les appels au barème de `web/e2e/cards-{generate,deliver,revoke,verify}.spec.ts` et `dues.spec.ts`

**Checkpoint** : US3 testable seule.

---

## Phase 4: User Story 4 — Catégorie, langue et exemption d'un membre (P1)

**Goal** : des fiches qui donnent un dû juste.
**Independent Test** : exempter avec un motif un membre en retard ; il sort des retards et son dû tombe à 0.

- [ ] T018 [P] [US4] Tests `TEST/members/MemberExemptionTests.java` : US4-1 à US4-7, « posée par erreur » (montants rétablis, 409 `EXEMPTION_OLD` pour un exercice antérieur), motif obligatoire (500 au plus), part versée d'un mois partiel conservée, retrait à partir du mois courant, exemption sur plusieurs exercices, exercices passés intacts, changement de catégorie limité aux mois à venir, mensualité à 0 refusée avec renvoi vers l'exemption
- [ ] T019 [US4] `MAIN/members/domain/MemberService.java` et `MAIN/members/web/dto/MemberInput.java`, `MemberDetail.java` : langue (`FR` par défaut), exemption (champ absent = inchangé), retrait ordinaire ou `exemptionMistake`, gel avant changement de catégorie ou d'exemption, journal sans donnée personnelle
- [ ] T020 [US4] Mensualité particulière : gel avant changement et montant > 0 dans `DueService.setException` et `clearException` ; anonymisation : motif remplacé par « Motif effacé » et notes de paiement effacées, dans `MemberService` ; compléter `TEST/members/MemberPrivacyTests.java`
- [ ] T021 [P] [US4] Formulaire `ADMIN/members/member-form.ts|html|spec.ts` : catégorie avec aide si vide, langue, « Exempté » et motif (erreur sous le champ, focus) ; au retrait pendant l'exercice de la pose, choix « Retirer à partir de ce mois » ou « Exemption posée par erreur »
- [ ] T022 [P] [US4] Fiche `ADMIN/members/member-detail.ts|html|spec.ts` : langue, exemption, « Décision du bureau », mois « Non concerné », invitation à compléter la catégorie, part non imputée signalée
- [ ] T023 [US4] E2E dans `web/e2e/dues.spec.ts` (mobile et desktop) : exempter puis retirer l'exemption (ordinaire et par erreur), membre arrivé en cours d'exercice ; remplacer l'exception à 0 par l'exemption dans `web/e2e/cards-{generate,deliver,revoke,verify}.spec.ts`

**Checkpoint** : US3 et US4 testables seules.

---

## Phase 5: User Story 2 — Encaisser des mois de cotisation (P1)

**Goal** : encaisser des mois choisis, créer la recette et remettre un reçu.
**Independent Test** : encaisser 1 000 MRU pour novembre et décembre sur Espèces ; recette en caisse, deux mois « Payé », numéro de reçu affiché.

- [ ] T024 [P] [US2] Tests `TEST/cashbook/IncomeReceiptNumbersTests.java` : série continue par exercice, aucun trou après un échec, 20 attributions simultanées sans doublon
- [ ] T025 [P] [US2] Tests `TEST/members/DuePaymentTests.java` (réécrits) : US2-1 à US2-6, recette et parts exactes, `ABOVE_DUE`, `EXEMPT`, `AMOUNT_UNKNOWN`, `NOT_OWED`, `ANONYMIZED`, mois absent = 400, exercice passé (recette et numéro à la date du paiement), annulation, invariant SC-003
- [ ] T026 [P] [US2] Test `TEST/members/DuePaymentConcurrencyTests.java` : deux encaissements simultanés, complets ou partiels, donnent une seule recette et un 409 `DUES_CHANGED`
- [ ] T027 [P] [US2] `MAIN/members/domain/AmountInWords.java` et `TEST/members/domain/AmountInWordsTests.java` (0, 1, 21, 71, 80, 81, 200, 201, 1 000, 1 001, 80 000, 1 000 000)
- [ ] T028 [US2] `MAIN/cashbook/api/IncomeReceiptNumbers.java` (`int next(int fiscalYear)`, transaction obligatoire) et son implémentation dans `MAIN/cashbook/domain/`, incrément atomique de `income_receipt_counter` (R-07)
- [ ] T029 [US2] `MAIN/members/domain/DuePaymentService.java`, `DueReceipt.java` et repository : verrou, comparaison de `expectedDue`, gel, recette, parts du plus ancien au plus récent, reçu, journal (R-04, R-05) ; retirer `Overpayment` et le report
- [ ] T030 [US2] `MAIN/members/web/DueController.java` : `GET /dues/{memberId}/{fiscalYear}`, `POST …/payments` et erreurs du contrat ; droits dans `MembersAuthorizationTests.java`
- [ ] T031 [US2] Reçu : `MAIN/members/infra/DueReceiptPdf.java` (A5, `PrintText`, membre, montant en chiffres et en lettres, date, compte, mois, « Annulé ») et `MAIN/members/web/DueReceiptController.java` (`receipt.pdf`, `no-store`, 404 sans reçu) ; test `TEST/members/DueReceiptTests.java` (US2-7, nom arabe, membre anonymisé, 401 et 403)
- [ ] T032 [US2] `MAIN/members/domain/DueMessages.java` (reçu, FR et AR) et `GET /dues/payments/{id}/message` ; test `TEST/members/DueMessagesTests.java` (US2-8, langue par défaut, sans téléphone)
- [ ] T033 [P] [US2] Composant `UI/month-picker/month-picker.ts|spec.ts` (`aria-pressed`, état en texte, cibles ≥ 44 px, mois payés ou non concernés désactivés), test axe, export dans `web/projects/ui/src/public-api.ts`
- [ ] T034 [US2] Page `ADMIN/dues/payment-page.ts|html|spec.ts`, route `/dues/pay?member=&year=` (exercice en cours par défaut, exercice passé possible et affiché) : membres en retard puis recherche, mois présélectionnés, montant proposé, partiel annoncé, dépassement bloqué, récapitulatif, rechargement sur `DUES_CHANGED` ; exemptés non proposés ; supprimer `payment-dialog.ts|html|spec.ts`
- [ ] T035 [US2] Confirmation `ADMIN/dues/payment-receipt.ts|html|spec.ts` : recette, nouveau statut, numéro, « Reçu PDF », « WhatsApp » (`navigator.share` avec le PDF, sinon lien), autre membre, retour ; reçus et mois couverts dans la fiche `ADMIN/members/member-detail`
- [ ] T036 [US2] E2E `web/e2e/dues-payment.spec.ts` (mobile et desktop, balayage 360 à 1920 px) : deux mois, avance, mois d'un exercice passé, partiel, dépassement, reçu, double validation dans deux onglets ; durée du parcours mobile < 1 minute (SC-002)

**Checkpoint** : US2, US3 et US4 testables seules.

---

## Phase 6: User Story 1 — Voir qui est à jour, mois par mois (P1)

**Goal** : un suivi exact quand les mois et les membres n'ont pas tous le même montant.
**Independent Test** : 500 MRU par mois, délai 30 jours, sept. et oct. payés : au 15 décembre, nov. « Dû », déc. « À venir », membre « En retard » avec 500 MRU dus.

- [ ] T037 [P] [US1] Tests `TEST/members/DueOverviewTests.java` : US1-1 à US1-5, montants mélangés, filtres, `missingCategory`, anciens comptés dans l'encaissé, exemptés et « montant à confirmer » jamais en retard (SC-004), export avec une colonne par mois et « Non concerné » (FR-010), 200 membres sans requête par membre
- [ ] T038 [P] [US1] État « Non concerné » dans `UI/month-cell/month-cell.ts|spec.ts`
- [ ] T039 [US1] `ADMIN/dues/dues-page.ts|html|spec.ts` et `dues.models.ts` : détail et reste par mois, « Payé jusqu'à » sur la suite continue, rappel des montants du barème, avertissement des membres sans catégorie avec lien vers le registre, liens vers `/dues/pay` et `/dues/scale`
- [ ] T040 [US1] E2E dans `web/e2e/dues.spec.ts` (mobile et desktop) : indicateurs, grille, liste, filtres, recherche, avertissement ; SC-001 : avec 200 membres, retards et montant dû visibles sans défilement en moins d'une seconde

**Checkpoint** : toutes les stories P1 livrées.

---

## Phase 7: User Story 5 — Relancer un membre en retard (P2)

**Goal** : un rappel déjà rédigé dans la langue du membre.
**Independent Test** : un membre de langue arabe qui doit septembre et octobre ; message en arabe avec ces deux mois et le total.

- [ ] T041 [P] [US5] Tests de relance dans `TEST/members/DueMessagesTests.java` : US5-1 et US5-2, FR et AR, un ou plusieurs mois, reste d'un mois partiel, 409 `NOTHING_DUE`, 401 et 403
- [ ] T042 [US5] Relance dans `MAIN/members/domain/DueMessages.java` et `GET /dues/{memberId}/{fiscalYear}/reminder` dans `MAIN/members/web/DueController.java` ; textes arabes marqués `[À CONFIRMER]` dans la Javadoc
- [ ] T043 [US5] « Relancer » dans `ADMIN/dues/dues-page` et `ADMIN/members/member-detail` : message de l'API, bouton désactivé et expliqué sans téléphone ; retirer `reminderMessage` de `dues.models.ts` ; E2E dans `web/e2e/dues.spec.ts`

---

## Phase 8: Polish & transverse

- [ ] T044 Cohérence FR-012 : `TEST/members/DashboardLateDuesTests.java`, `MemberDirectoryTests.java`, `TEST/reports/DuesSummaryTests.java` et `TEST/cards/CardGenerationTests.java` donnent les statuts et totaux du suivi ; adapter `ADMIN/reports/` et `ADMIN/cards/` si besoin
- [ ] T045 [P] Journal d'activité (FR-011) : test `TEST/members/DueActivityLogTests.java`, une entrée par action et aucun nom, téléphone ni motif d'exemption dans les journaux applicatifs
- [ ] T046 [P] Mettre à jour `specs/014-membres-cotisations/spec.md` (règles remplacées par la 022) et `docs/specs-input/014.2-bareme/spec-input.md` (couvert par l'US3)
- [ ] T047 `cd api && ./mvnw verify`, `cd web && npm run build && npm test && npm run e2e`, Lighthouse sur `/dues`, `/dues/pay` et `/dues/scale` (ajoutés à `SCREENS` de `web/e2e/admin-lighthouse.spec.ts`, accessibilité ≥ 95)
- [ ] T048 Dérouler les neuf parcours de `specs/022-cotisation-mensuelle/quickstart.md` à 390 px et 1440 px
- [ ] T049 Revues `revue-spec`, `revue-securite` et `revue-a11y-rtl` sur le diff ; corriger les points bloquants et relancer
- [ ] T050 `verification-maquette` (mode A) sur les fichiers `web/` modifiés ; présenter le rapport et n'appliquer que les lots validés par l'utilisateur
- [ ] T051 Ouvrir la PR vers `main` avec les hypothèses et les points `[À CONFIRMER]` ; mettre à jour la carte Trello

---

## Dépendances

- T001 et T002 → aucune. T003 → T004 → T005, T006 ; T006 et T007 → T008 → T009, T010.
- **US3** : après la phase 2. T013 → T014 → T016 ; T015 → T016 → T017.
- **US4** : après la phase 2 (T009). Indépendante de US3 en code ; ses E2E utilisent un barème fixé.
- **US2** : après US3 (montants) et US4 (langue, exemption). T028 → T029 → T030 → T034 → T035 → T036 ; T002 et T027 → T031 ; T033 → T034.
- **US1** : après US2 et US3 pour les liens ; T037 et T038 possibles dès la phase 2.
- **US5** : après T032 et US4.
- **Phase 8** : après toutes les stories ; T047 → T048 → T049 → T050 → T051.
- Fichiers partagés, jamais en parallèle : `dues.spec.ts` (T017, T023, T040, T043), `MembersAuthorizationTests.java` (T014, T030), `member-detail` (T022, T035, T043), `DueMessages` et `DueMessagesTests` (T032, T041, T042), `DueController` (T030, T042), `dues-page` (T010, T039, T043).

## Parallélisme

```text
Phase 2 : T005 ∥ T006 (après T004)
US3     : T011 ∥ T012, puis T015 pendant T013 et T014
US4     : T021 ∥ T022 (après T019)
US2     : T024 ∥ T025 ∥ T026 ∥ T027 ∥ T033
US1     : T037 ∥ T038
Polish  : T045 ∥ T046
```

## Stratégie

**MVP** : phases 1 à 3 (reprise et barème par catégorie), vérifiable seul. Puis US4 → US2 → US1 → US5, un commit par tâche ou groupe cohérent. Pas de mise en production avant la fin de US2 : l'ancien encaissement est retiré avec T029 et T034. Chaque écran est livré en mobile ET en desktop.
