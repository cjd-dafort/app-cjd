# Tasks: Contrôle de caisse et clôture du mois

- [x] T001 Migration `V013_5` et nettoyage des tables dans `AuthIntegrationTest`
- [x] T002 [US1] Domaine et routes `/counts`, opération d'écart, tests
- [x] T003 [US2] Garde des mois clôturés dans `TransactionService`, routes `/closings`, `DueReceiptChecks`, tests
- [x] T004 Tests 401 / 403 des nouvelles routes
- [x] T005 [US1] [US2] Écran `closing-page` et son test ; lien dans `cash-page` ; détail d'une opération
- [x] T006 `web/e2e/closing.spec.ts` et `widths.spec.ts`
- [x] T007 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl`
- [ ] T008 Suite complète (`verify`, `build`, `npm test`, Playwright) et `verification-maquette`

## Analyse (speckit-analyze, 2026-12-24)

FR-001 à FR-006 et les cinq scénarios ont une tâche et un test ; aucun conflit avec la constitution.

## Résultats (2026-12-24)

- API : 177 tests ciblés verts (caisse, rapports, tableau de bord, paiements et reçus de cotisation, modules).
- Front : 79 tests verts (caisse et tableau de bord), contrôle de types ; garde-fous 20 / 20.
- Revues spec, sécurité et accessibilité : aucun point bloquant ; remarques corrigées (compte contrôlé figé, décisions en
  attente pendant une clôture, focus et annonces de l'écran), sans nouvelle passe de revue après correction.
- Non fait, à la demande de l'utilisateur (T008) : `verify` complet, `npm run build`, `npm test` complet, Playwright (dont
  `closing.spec.ts`, écrit mais jamais lancé), Lighthouse, `verification-maquette`.
