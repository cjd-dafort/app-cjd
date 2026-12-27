# Tasks: Modèle commun de saisie, confirmation et annulation

**Input**: `specs/011.3-modele-saisie/` (spec, plan, research, data-model, contracts, quickstart)

Chemins : `A` = `web/projects/admin/src/app`, `UI` = `web/projects/ui/src/lib`, `J` = `api/src/main/java/mr/cjd/site`, `T` = `api/src/test/java/mr/cjd/site`.

## Phase 1 — Fondations

- [X] T001 [P] Composant `ui-toast` (message, action, survol et focus signalés, `role="status"`, sans transition si `prefers-reduced-motion`, 360 px, propriétés logiques) avec tests Vitest et axe dans `UI/toast/`, export dans `web/projects/ui/src/public-api.ts`
- [X] T002 Service `UndoToast` (un seul message, 8 s avec annulation, 3,2 s sans, décompte suspendu) et `bo-toast-host` dans `A/shared/undo-toast.ts` + tests ; hôte dans `A/layout/bo-shell.ts`, au-dessus de la barre d'onglets au téléphone
- [X] T003 [P] `HasUnsavedChanges`, `unsavedChangesGuard` (`bo-confirm-dialog`, « Continuer » / « Abandonner », session expirée : passe) et écoute `beforeunload` dans `A/shared/unsaved-changes.ts` + tests

## Phase 2 — US1 Ne pas perdre une saisie (P1)

**Test indépendant** : Paramètres et fiche d'une dépense (quickstart 1 et 3).

- [X] T004 [US1] Paramètres : `hasUnsavedChanges`, garde sur la route `settings` (`A/app.routes.ts`), « Non enregistré », « Annuler » (valeurs enregistrées, « Modifications annulées ») dans `A/pages/settings/settings.{ts,html}` + tests des scénarios 1 à 6
- [X] T005 [US1] Fiche : motif ou annulation commencés = saisie ; avertissement en bas de fiche (`role="alert"`) avant ligne, onglet, page, fermeture et autre route (dont la route de la page entière d'une opération, `A/app.routes.ts`), dans `A/pages/cash/transaction-detail.{ts,html}`, `A/pages/cash/cash-journal-desktop.{ts,html}`, `A/pages/cash/cash-list-state.ts`, `UI/data-list/data-list.ts` si nécessaire + tests

## Phase 3 — US2 Raison d'un bouton grisé (P1)

- [X] T006 [US2] Paramètres : « Enregistrer » en `aria-disabled` avec une seule raison reliée (« Aucune modification », « E-mail à corriger », « Tout est enregistré »), sur les deux formats, dans `A/pages/settings/settings.{ts,html}` + tests des scénarios 1 à 3
- [X] T007 [US2] Fiche : raison du bouton de refus tant que le motif est vide (« Motif manquant ») dans `A/pages/cash/transaction-detail.{ts,html}` + test

## Phase 4 — US3 Se tromper sans conséquence (P1)

- [X] T008 [US3] Migration `api/src/main/resources/db/migration/V022_9__cash_validation_undo.sql` : `cash_transaction_guard()` admet `VALIDATED → PENDING` seulement si rien d'autre que `status`, `decided_by`, `decided_at`, `version` ne change et que les deux décisions sont nulles ; test dans `T/migration/`
- [X] T009 [US3] Tests d'API d'abord dans `T/cashbook/ValidationUndoIntegrationTest.java` : succès, soldes revenus, journal, autre personne (403), délai 13 s, mois clôturé, version, groupé tout ou rien, écart de caisse, 401, 403 éditeur et trésorier
- [X] T010 [US3] `CashTransaction.undoValidation`, `TransactionService.undoValidation`, `BulkValidation.undo` et `items` dans son résultat (`J/cashbook/domain/`), routes dans `J/cashbook/web/TransactionController.java`, autorisations dans `J/cashbook/infra/CashBookAuthorizations.java`, libellé dans `J/dashboard/domain/ActivityCatalog.java`
- [X] T011 [US3] Appels d'annulation dans `A/pages/cash/cash.service.ts`, libellé « validation annulée » dans `A/pages/cash/history.ts`
- [X] T012 [US3] Message « Annuler » après validation simple (`transaction-detail.ts`) et groupée (`cash-journal-desktop.ts`, confirmation préalable de la 011.2 retirée, lignes écartées rappelées) ; échec d'annulation dit et liste rechargée ; tests des scénarios 1 à 4 et 6
- [X] T013 [US3] Refus : titre nommant la dépense, conséquence, « Refuser la dépense », focus sur le choix sans effet (scénario 5) dans `A/pages/cash/transaction-detail.{ts,html}` + tests

## Phase 5 — US4 Clavier (P2)

- [X] T014 [US4] Ordre d'Échap (menu d'export, confirmation, avertissement, étape, fiche) et retour du focus dans `UI/data-list/`, `A/pages/cash/` + tests des scénarios 1 et 2
- [X] T015 [P] [US4] Flèches (inversées en arabe), Début et Fin sur les onglets de `UI/data-list/data-list.ts` et `UI/segmented-tabs/` : compléter et tester (scénario 3)

## Phase 6 — Finitions

- [X] T016 E2E mobile et desktop : `web/e2e/settings.spec.ts`, `web/e2e/cash.spec.ts` (dont largeur 360 px et NFR-08)
- [ ] T017 `docs/glossary.md` (annulation de validation), `./mvnw spotless:apply verify`, `npm run build && npm test`, E2E affectés
- [ ] T018 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl`, `verification-maquette` (rapport soumis), puis PR et CI

## Dépendances

T001 → T002 → T012 ; T003 → T004, T005 ; T008 → T009 → T010 → T011 → T012. US1 et US2 sont indépendantes de US3.

**Parallèle** : T001, T003, T008, T015.

**MVP** : phases 1 à 3 (saisie protégée et raisons), puis US3, puis US4.
