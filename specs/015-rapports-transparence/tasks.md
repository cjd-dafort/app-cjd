# Tasks: Rapports, subventions et transparence

**Input**: `specs/015-rapports-transparence/` (spec.md, plan.md, research.md, data-model.md, contracts/reports-api.yaml, quickstart.md)

**Tests** : requis (constitution IX, CLAUDE.md : chaque scénario d'acceptation devient un test). Écrire le test, le voir échouer, puis implémenter. Chaque route `/api/admin/**` nouvelle a son test « 401 sans session » et « 403 pour un éditeur » ; les routes ADMIN seulement ont aussi « 403 pour un trésorier ».

Chemins : `API = api/src/main/java/mr/cjd/site`, `TEST = api/src/test/java/mr/cjd/site`, `ADMIN = web/projects/admin/src/app`, `SITE = web/projects/site/src`, `UI = web/projects/ui/src/lib`, `MIG = api/src/main/resources/db/migration`.

Planches à relire dans l'artifact distant avant chaque écran : `BO-Mobile-Rapports`, `BO-PC-Rapports`, `Site-Transparence`, `Site-Transparence-Desktop`.

## Format : `[ID] [P?] [Story] Description`

---

## Phase 1 : Setup

- [X] T001 Vérifier que chaque identifiant de `data-model.md` et de `contracts/reports-api.yaml` figure dans `docs/glossary.md` (ajoutés au plan : `Grant`, `funder`, `Allocation`, `TransparencyReport`, `ExpenseGroup`, `agreement`, `directShare`) ; compléter sinon
- [X] T002 [P] Créer le module `API/reports/package-info.java` (`@ApplicationModule(allowedDependencies = {"cashbook :: api", "members :: api", "content :: api", "team :: api", "media :: api", "auth :: api", "publicsite", "common"})`) et les paquets `domain`, `infra`, `web` ; vérifier que `api/src/test/java/mr/cjd/site/ModulesTests.java` reste vert

## Phase 2 : Fondations (bloquantes)

- [X] T003 Migration `MIG/V015__reports.sql` exactement comme `data-model.md` : index `cash_transaction_report ON cash_transaction (status, transaction_date) WHERE reversal_of_id IS NULL` ; tables `grant_funding` (`funder` 1–100, `title` 1–140, `granted_amount > 0`, `start_date <= end_date`, `agreement_reference` ≤ 100, `status IN ('ONGOING','CLOSED')`, `version`), `transaction_allocation` (PK `transaction_id` → `cash_transaction`, `CHECK (grant_id IS NOT NULL OR action_id IS NOT NULL)`), `transaction_allocation_history`, `transparency_report` (`fiscal_year` unique, `draft jsonb NOT NULL`, `published jsonb NULL`, colonnes du socle `PublishableContent`, `CHECK ((published IS NULL) = (status = 'DRAFT'))`) ; index `grant_funding_status`, `transaction_allocation_grant`, `transaction_allocation_action`, `transparency_report_published`
- [X] T004 [P] Test `TEST/migration/MigrationV015Tests.java` : rejouée sur base vide après V013/V014, contraintes actives (montant ≤ 0, dates inversées, rattachement vide, `published` sans statut refusés)
- [X] T005 Interface `API/cashbook/api/CashFigures.java` (R-02) : records `YearFigures`, `CategoryAmount`, `MonthAmounts`, `AccountYear`, `TransactionLine` ; méthodes `year(FiscalYear, today)`, `transactions(Collection<UUID>)`, `transaction(UUID)` (remplace `exists` et `allocatable` : le module rapports juge sur le type et `reversal`), `expenseCategories()`, `donationCount(FiscalYear, today)`, `years()` ; Javadoc de la règle de comptage R-03
- [X] T006 Implémentation `API/cashbook/infra/CashFiguresQueries.java` (`JdbcClient`, `GROUP BY`) : recettes et dépenses = `status = 'VALIDATED' AND reversal_of_id IS NULL`, transferts exclus ; soldes par compte = règle des soldes de la SPEC 013 (`status IN ('VALIDATED','CANCELLED')`) au 1er septembre et au 31 août (ou aujourd'hui), entrées / sorties avec transferts, total hors transferts ; séries de septembre à août ; nombre de dépenses `PENDING` datées de l'exercice
- [X] T007 [P] Test `TEST/cashbook/CashFiguresTests.java` : recette annulée et sa contre-passation neutralisées, dépense à valider exclue et comptée, transfert exclu des totaux mais présent dans les entrées et sorties, « Disponible » = somme des soldes de l'écran Caisse, `donationCount` inchangé après renommage de « Don » (identifiant fixe, R-08)
- [X] T008 [P] Interface `API/content/api/ActionDirectory.java` (id, titre FR, année scolaire) + implémentation `API/content/infra/ActionDirectoryQueries.java` ; test `TEST/content/ActionDirectoryTests.java`
- [X] T009 `API/reports/infra/ReportsAuthorizations.java` (`SecurityCustomization` du module, comme `CashBookAuthorizations`) : `/api/admin/reports/**`, `/api/admin/grants/**`, `/api/admin/allocations/**`, `/api/admin/transparency/**` → ADMIN ou TREASURER ; écriture sur `/api/admin/transparency/**` → ADMIN ; `/api/public/transparency` ouvert
- [X] T010 [P] Test `TEST/reports/ReportsAuthorizationTests.java` : pour chaque route du contrat, 401 sans session et 403 pour un éditeur ; 403 pour un trésorier sur `PUT /transparency/{year}`, `/preview`, `/publish`, `/unpublish` (SC-006) ; à compléter à chaque phase
- [X] T011 [P] `API/reports/domain/ReportErrors.java` (messages français en ProblemDetail : « Rechargez », « Clôturez la subvention », « Cette opération ne peut pas être rattachée ») (le gestionnaire global `common.ApiExceptionHandler` convertit déjà `ApiError` : pas de `ReportsExceptions` propre)
- [X] T012 `ADMIN/layout/navigation.ts` : entrée `reports` → `delivered: true`, rôles ADMIN + TREASURER (onglet 4 du trésorier) ; route `/reports` dans `ADMIN/app.routes.ts` avec `roleGuard` ; `ADMIN/pages/reports/reports.models.ts` et `reports.service.ts` (squelette) ; test du menu mis à jour

**Checkpoint** : base, lecture des chiffres de la caisse et droits prêts.

---

## Phase 3 : US1 — Voir le bilan de l'exercice (P1) 🎯 MVP

**But** : écran `/reports` avec exercice, quatre chiffres, catégories, graphique mensuel, soldes par compte, à valider exclues, mention provisoire.
**Test indépendant** : sur un jeu d'opérations connu, chiffres, barres et soldes égaux au calcul fait à la main (quickstart §1).

- [X] T013 [P] [US1] Test `TEST/reports/AnnualReportTests.java` : US1.1 à US1.6 (quatre chiffres, catégories triées avec pourcentages au plus fort reste, 12 mois, soldes et total hors transferts, « N opérations à valider exclues », `closed` faux pour l'exercice en cours, exercice futur → 400, exercice vide → zéros)
- [X] T014 [P] [US1] Test de propriété `TEST/reports/AnnualReportPropertyTests.java` : 500 opérations aléatoires (recettes, dépenses validées / à valider / rejetées, transferts, annulations) ; totaux = somme des opérations validées non annulées ; temps < 3 s (SC-001)
- [X] T015 [US1] `API/reports/domain/Shares.java` (pourcentages entiers au plus fort reste, somme = 100, part < 1 % → 0 marquée) + test `TEST/reports/SharesTests.java`
- [X] T016 [US1] `API/reports/domain/AnnualReportService.java` (à partir de `CashFigures.year`) et `API/reports/web/ReportController.java` : `GET /api/admin/reports/years`, `GET /api/admin/reports/annual?year=` ; le bilan est un `record` de valeurs (`API/reports/domain/AnnualReport.java`, aucune entité) renvoyé tel quel, conforme au contrat
- [X] T017 [P] [US1] Composant `UI/stat-tile/` (libellé, pastille de couleur facultative, montant via `ui-amount`, signe et couleur du résultat) + test Vitest et axe ; export dans `public-api.ts`
- [X] T018 [P] [US1] Composant `UI/month-bars/` (SVG calculé, barres recettes / dépenses par mois, `role="img"`, titre et description, info-bulle au toucher, au survol et au clavier, axe en k MRU, lettres des mois au téléphone et abréviations sur ordinateur, propriétés logiques) ; alternative texte des données (FR-014, R-11) : tableau des 12 mois (mois, recettes, dépenses) masqué visuellement mais lu par les lecteurs d'écran, et lien « Voir les montants par mois » qui l'affiche + tests Vitest et axe (le tableau contient les 12 montants)
- [X] T019 [P] [US1] Composant `UI/share-bars/` (lignes « libellé · montant · % » avec barre proportionnelle, couleur en entrée, « < 1 % ») + tests Vitest et axe
- [X] T020 [US1] Page `ADMIN/pages/reports/reports-page.ts` (+ html, css) d'après BO-Mobile-Rapports et BO-PC-Rapports : sélecteur d'exercice « Exercice 2025-2026 (clôturé / en cours) », 4 `ui-stat-tile` (2 × 2 au téléphone, 4 sur ordinateur), « Montants en MRU », graphique « Recettes et dépenses par mois » avec son alternative texte (US1.3, FR-014), « Recettes par catégorie » et « Dépenses par catégorie », « Soldes par compte » (tableau sur ordinateur, cartes au téléphone, note sur les transferts), mention des opérations à valider, « Exercice non clôturé » ; emplacements prévus pour Subventions, Transparence et Exports (phases suivantes)
- [X] T021 [US1] Tests Vitest `ADMIN/pages/reports/reports-page.spec.ts` à 390 et 1440 px (changement d'exercice, états vide et chargement, axe)
- [X] T022 [US1] E2E `web/e2e/reports.spec.ts` (projets mobile et desktop) : un trésorier ouvre Rapports, change d'exercice, lit les chiffres attendus ; aucun défilement horizontal de 360 à 1920 px ; un éditeur ne voit pas l'entrée

**Checkpoint** : US1 livrable seule (MVP).

---

## Phase 4 : US2 — Suivre une subvention (P1)

**But** : subventions (création, modification, clôture, suppression sans opération, convention privée) et rattachement des opérations.
**Test indépendant** : « Bailleur X » 500 000, recette 250 000 et dépense 80 000 rattachées → « Reçu 250 000 · dépensé 80 000 (32 %) · reste 170 000 MRU » (quickstart §2).

- [X] T023 [P] [US2] Test `TEST/reports/GrantTests.java` : US2.1, US2.3 (« Dépassement de N MRU »), US2.5 (clôture, rouverture, liste par défaut `ONGOING`), FR-015 (suppression 409 avec rattachement, 204 sans), validations (`funder` 1–100, `title` 1–140, `grantedAmount > 0`, `startDate <= endDate`, `agreementReference` ≤ 100), version absente → 400, périmée → 409, chiffres : reçu 0 → `spentShare` 0, reste négatif, `toReceive = max(granted − received, 0)`
- [X] T024 [P] [US2] Test `TEST/reports/AllocationTests.java` : US2.2 (rattacher une dépense validée : ligne `cash_transaction` inchangée — montant, date, compte, catégorie, justificatif, version), changer, retirer (ligne supprimée), historique (qui, quand, avant, après), transfert ou contre-passation → 422, subvention clôturée → 422 pour un nouveau rattachement, opération inconnue → 404, versement en plusieurs fois (reçu = somme), dépense à valider rattachée exclue des chiffres
- [X] T025 [P] [US2] Test `TEST/reports/GrantAgreementTests.java` : US2.4 (PDF accepté, autre type 415 par signature, > 15 Mo 413, lecture `no-store` + `nosniff`, 401 sans session, 403 éditeur, remplacement conservé)
- [X] T026 [US2] Entités et dépôts `API/reports/domain/Grant.java`, `GrantStatus.java`, `Allocation.java`, `AllocationHistory.java`, `API/reports/infra/GrantRepository.java`, `AllocationRepository.java`, `AllocationHistoryRepository.java`
- [X] T027 [US2] `API/reports/domain/GrantFigures.java` et `GrantService.java` (création, modification versionnée, clôture, rouverture, suppression, chiffres à partir de `CashFigures.transactions` des opérations rattachées, `ActivityPerformed` : `GRANT_CREATED`, `GRANT_UPDATED`, `GRANT_CLOSED`, `GRANT_REOPENED`, `GRANT_DELETED`, `GRANT_AGREEMENT_ATTACHED`) ; convention via `media.api.PrivateDocuments` sous `private/agreements/`
- [X] T028 [US2] `API/reports/domain/AllocationService.java` (contrôles `CashFigures.allocatable`, `ActionDirectory`, statut de la subvention ; historique ; `ActivityPerformed` `ALLOCATION_CHANGED`)
- [X] T029 [US2] `API/reports/web/GrantController.java` (`/api/admin/grants`, `/{id}`, `/close`, `/reopen`, `/agreement`) et `AllocationController.java` (`/api/admin/allocations/options`, `/{transactionId}`) + DTO, conformes au contrat ; limite Caddy de 17 Mo sur `/api/admin/grants/*/agreement` dans `infra/Caddyfile`
- [X] T030 [P] [US2] Composant `UI/progress-bar/` (barre « % du reçu dépensé », `role="img"` + `aria-label`, plafonnée visuellement à 100 %) + tests Vitest et axe
- [X] T031 [US2] Carte « Subventions » dans `ADMIN/pages/reports/reports-page` (bailleur, intitulé, `ui-progress-bar`, « Reçu X · dépensé Y (P %) · reste Z MRU », lien « Rapport », « Ajouter » ; avertissement « Dépassement de N MRU ») d'après les deux planches
- [X] T032 [US2] Formulaire `ADMIN/pages/reports/grant-form.ts` (routes `/reports/grants/new` et `/reports/grants/:id/edit`) : une colonne au téléphone, page entière avec colonne de droite (convention, glisser-déposer) sur ordinateur (R-13) ; choix facultatifs action et partenaire ; Clôturer / Rouvrir / Supprimer selon les règles ; tests Vitest 390 et 1440 px
- [X] T033 [US2] Champ « Subvention / Action » `ADMIN/pages/cash/allocation-field.ts` dans `ADMIN/pages/cash/transaction-detail` (listes natives, enregistrement immédiat, historique ; absent pour un transfert ou une contre-passation) ; tests Vitest
- [X] T034 [US2] E2E `web/e2e/reports.spec.ts` (mobile et desktop) : scénario quickstart §2 de bout en bout — écrit, exécuté à T067

---

## Phase 5 : US3 — Rapport pour un bailleur (P2)

**But** : rapport d'une subvention, CSV et impression.
**Test indépendant** : sur la subvention de US2, 2 opérations et solde 170 000 MRU ; le CSV contient les mêmes lignes (quickstart §3).

- [X] T035 [P] [US3] Test `TEST/reports/GrantReportTests.java` : US3.1 (en-tête, opérations avec statut et `counted`, annulée listée « Annulée » et non comptée, référence de justificatif, totaux par catégorie), US3.2 (CSV : BOM, `;`, mêmes lignes ; `REPORT_EXPORTED` au journal d'activité)
- [X] T036 [US3] `GET /api/admin/grants/{id}/report` et `/report/export.csv` dans `API/reports/web/GrantController.java` ; `API/reports/infra/ReportCsv.java` (via `common.CsvWriter`)
- [X] T037 [US3] Page `ADMIN/pages/reports/grant-report.ts` (`/reports/grants/:id`) : cartes chiffrées (`ui-stat-tile`), liste des opérations (cartes au téléphone, tableau sur ordinateur), totaux par catégorie (`ui-share-bars`), « Exporter (CSV, Excel) », « Imprimer » ; tests Vitest 390 et 1440 px
- [X] T038 [US3] Page d'impression `ADMIN/pages/reports/print/grant-print.ts` (`/reports/grants/:id/print`, `@media print`, sans coque, liste des justificatifs référencés) ; test Vitest du rendu

---

## Phase 6 : US4 — État des cotisations de l'exercice (P2)

**But** : compteurs et totaux des cotisations, version publique sans nom.
**Test indépendant** : compteurs égaux à l'écran Cotisations ; version publique sans aucun nom (quickstart §4).

- [X] T039 [P] [US4] Test `TEST/reports/DuesSummaryTests.java` : US4.1 (compteurs par `DueStatus`, encaissé, dû à ce jour, attendu, égaux à `DueService.overview`), US4.2 (réponse et CSV public : aucun nom de membre, vérifié avec des noms connus du jeu), 401/403
- [X] T040 [US4] Interface `API/members/api/DueFigures.java` + implémentation `API/members/domain/DueFiguresService.java` (délègue à `DueService.overview`, sans `lines`) ; déclarer `members :: api` dans les dépendances de `reports`
- [X] T041 [US4] `GET /api/admin/reports/dues` et `/dues/export.csv` dans `API/reports/web/ReportController.java`
- [X] T042 [US4] Section `ADMIN/pages/reports/dues-summary.ts` (bloc de l’écran Rapports : compteurs avec `ui-due-status`, totaux, bascule « Version publique » qui ne garde qu’export CSV public et impression `ADMIN/pages/reports/print/dues-print.ts` (`/reports/dues/print?year=`, sans coque)) ; tests Vitest 390 et 1440 px

---

## Phase 7 : US5 — Exports de l'assemblée générale (P2)

**But** : bloc « Exports » : Bilan de l'AG (impression), Journal des opérations, Cotisations par membre ; tous journalisés.
**Test indépendant** : chaque export contient les chiffres affichés et apparaît au journal d'activité (quickstart §5).

- [X] T043 [P] [US5] Test `TEST/reports/AnnualExportTests.java` : CSV du bilan (sections totaux, catégories, mois, comptes ; mêmes chiffres que `/annual`), `REPORT_EXPORTED` avec l'exercice ; test que l'export du journal de la caisse filtré `from`/`to` sur l'exercice est journalisé (existant SPEC 013)
- [X] T044 [US5] `GET /api/admin/reports/annual/export.csv` dans `API/reports/web/ReportController.java` via `ReportCsv`
- [X] T045 [US5] Page d'impression `ADMIN/pages/reports/print/annual-print.ts` (`/reports/print/annual?year=`) : en-tête de l'association, exercice, chiffres, catégories, soldes, « Exercice non clôturé » si besoin, emplacements de signature du trésorier et du président ; `window.print()` à l'ouverture ; `@media print`
- [X] T046 [US5] Bloc « Exports » dans `ADMIN/pages/reports/reports-page` : liste au téléphone, carte de la colonne de droite sur ordinateur, avec « Bilan de l'AG · PDF », « Journal des opérations · Excel » (export caisse filtré sur l'exercice), « Cotisations par membre · Excel » (export SPEC 022), « Chaque export est inscrit au journal d'activité » ; en-tête desktop « Journal (Excel) » et « Bilan de l'AG (PDF) » ; tests Vitest

---

## Phase 8 : US6 — Publier une synthèse sur le site (P2)

**But** : éditeur de synthèse (groupes, part aux élèves, bailleurs, textes FR/AR), aperçu, publication figée, dépublication ; section et page du site.
**Test indépendant** : publier → section visible en `/fr` (et `/ar` si complet) ; dépublier → section, lien et entrée du plan du site absents (quickstart §6).

- [ ] T047 [P] [US6] Test `TEST/reports/TransparencyEditorTests.java` : brouillon créé à la première lecture et pré-rempli (groupes et catégories « aux élèves » de R-07, textes FR proposés, AR vides et listés dans `missing`), reprise des réglages de la synthèse précédente, catégorie non groupée ajoutée au dernier groupe et listée, validation (1 à 8 groupes, catégories distinctes, intitulés ≤ 80, textes ≤ 400), version, trésorier en lecture seule
- [ ] T048 [P] [US6] Test `TEST/reports/TransparencyPublishTests.java` : US6.5 (publication : copie figée, `TRANSPARENCY_PUBLISHED`), US6.7 (nouvelle opération → copie publiée inchangée, `figuresChanged` vrai), US6.8 (AR incomplet → publié en FR seul, avertissement), US6.9 (dépublier → `published` nul, brouillon gardé), exercice sans opération → 422, deux publications concurrentes → une seule, l'autre 409, bailleurs cités (R-09 : recette rattachée dans l'exercice, retrait par l'administrateur, dédoublonnage, logo du partenaire visible), `donationCount`, résultat ≤ 0 → texte `remainingNone`
- [ ] T049 [P] [US6] Test `TEST/reports/PublicTransparencyTests.java` : 404 sans synthèse ou langue incomplète, 200 `max-age=60`, la plus récente publiée seulement (FR-016), aperçu par jeton → brouillon calculé `no-store` et `preview: true`, jeton invalide → version publiée
- [ ] T050 [P] [US6] Test `TEST/reports/PublicTransparencyPrivacyTests.java` (SC-003) : jeu avec noms de membres, bénéficiaires, libellés d'opérations, références de convention connus ; aucun n'apparaît dans la réponse publique ni dans `published` ; aucun identifiant interne
- [ ] T051 [P] [US6] Test `TEST/publicsite/SitemapTransparencyTests.java` (SC-004) : `/fr/transparence` absent sans publication, présent après, absent après dépublication ; `/ar/transparence` seulement si l'arabe est complet
- [ ] T052 [US6] `API/reports/domain/TransparencyReport.java` (hérite de `PublishableContent`), `TransparencyDraft.java`, `ExpenseGroup.java`, `TransparencySnapshot.java` (records sérialisés en `jsonb`), `API/reports/infra/TransparencyReportRepository.java`
- [ ] T053 [US6] `API/reports/domain/TransparencyService.java` : brouillon par défaut (R-06, R-07), calcul (chiffres de `CashFigures.year`, `Shares`, groupes, part aux élèves, bailleurs, `donationCount`), enregistrement, aperçu (`PreviewToken` existant), publication figée dans une transaction, dépublication, état (`figuresChanged`, `onSite`, `languages`) ; `ActivityPerformed` `TRANSPARENCY_SAVED` / `_PUBLISHED` / `_UNPUBLISHED`
- [ ] T054 [US6] `API/reports/web/TransparencyAdminController.java` (`/api/admin/transparency`, `/{year}`, `/preview`, `/publish`, `/unpublish`) et `PublicTransparencyController.java` (`GET /api/public/transparency?lang=&preview=`, `CacheControl.maxAge(60 s).cachePublic()`, `no-store` en aperçu) + DTO conformes au contrat
- [ ] T055 [US6] `API/reports/infra/TransparencyPresenceImpl.java` (bean qui remplace le défaut de `PublicSiteConfig`) : chemins `/fr/transparence`, `/ar/transparence` selon les langues publiées
- [ ] T056 [P] [US6] Composant `UI/stacked-bar/` (barre empilée des ressources, couleurs de la maquette, `role="img"` + `aria-label` récapitulatif, propriétés logiques, sens RTL) + tests Vitest et axe
- [ ] T057 [US6] Carte « Transparence sur le site » dans `ADMIN/pages/reports/reports-page` (pastille « Publié » / « Non publié » / « Modifié », « Bilan publié le … en français et en arabe », « Chiffres modifiés depuis la publication », « Voir sur le site », « Republier » et lien vers l'éditeur pour l'administrateur) d'après les deux planches
- [ ] T058 [US6] Éditeur `ADMIN/pages/reports/transparency-editor.ts` (`/reports/transparency/:year`) : groupes (intitulés FR/AR, catégories), cases « directement aux élèves », bailleurs cités (retirer), textes FR/AR avec compteurs, repères `[À CONFIRMER]`, rappel « aucun nom de membre ou de donateur particulier », Enregistrer / Aperçu / Publier / Dépublier ; onglets `ui-segmented-tabs` au téléphone, aperçu à droite sur ordinateur (R-13) ; tests Vitest 390 et 1440 px
- [ ] T059 [US6] Site : `SITE/app/transparency/transparency.service.ts` lit `GET /api/public/transparency?lang=` (et `preview`) ; `transparency.resolver.ts` renvoie la synthèse ou `null` ; `SITE/app/pages/home/nav-sections.ts` et `home.ts` utilisent sa présence ; tests Vitest mis à jour
- [ ] T060 [US6] Section `SITE/app/transparency/transparency-section.ts` d'après Site-Transparence et Site-Transparence-Desktop : surtitre, titre, introduction avec l'exercice, encart « N % des dépenses sont allées directement aux élèves », carte Ressources (`ui-stacked-bar` + liste), carte Dépenses (`ui-share-bars`), encart restant disponible, « Ils ont financé cette année » (logos ou noms, « Et N dons de particuliers. Merci. »), « Faire un don », « Bilan complet (PDF) », mention de publication et « Les montants individuels des dons ne sont jamais publiés » ; bandeau « Aperçu — non publié » ; chiffres occidentaux avec séparateur de milliers ; RTL par propriétés logiques
- [ ] T061 [US6] Page `SITE/app/transparency/transparency-page.ts` (route `':lang/transparence'` dans `SITE/app/app.routes.ts`, 404 sans synthèse, imprimable `@media print`, balises SEO) ; clés `transparency.*` dans `SITE/i18n/fr.json` et `ar.json` (libellés d'interface uniquement)
- [ ] T062 [US6] Tests Vitest du site `SITE/app/transparency/*.spec.ts` et test de rendu serveur : section absente sans synthèse (aucun lien), présente avec, masquée en arabe si incomplet, aucun texte d'interface codé en dur ; confidentialité du HTML rendu (SC-003) : avec un jeu contenant des noms de membres, de bénéficiaires, des libellés et montants d'opérations et des références de convention connus, aucun n'apparaît dans le rendu serveur de `/fr`, `/ar`, `/fr/transparence` et `/ar/transparence`
- [ ] T063 [US6] E2E `web/e2e/transparency.spec.ts` (mobile et desktop) : préparation, aperçu, publication FR, section visible sur `/fr`, absente de `/ar`, complétion AR et republication, RTL, dépublication ; aucun défilement horizontal

---

## Phase 9 : Finitions

- [ ] T064 [P] `scripts/seed-demo.mjs` : subventions (avec et sans partenaire), rattachements, synthèse publiée de l'exercice précédent (SPEC 020, T006) ; rejouable, jamais en production
- [ ] T065 [P] Comparer chaque écran livré aux planches de l'artifact distant (BO-Mobile-Rapports, BO-PC-Rapports, Site-Transparence, Site-Transparence-Desktop) ; noter les écarts gardés dans `research.md` R-14 ; pour les 7 écrans sans planche (écart déclaré, `plan.md` *Complexity Tracking*), joindre des captures à 390 et 1440 px au compte rendu et à la PR pour la validation du bureau
- [ ] T066 [P] Lighthouse « mobile 4G lente » et « desktop » sur `/fr` avec la section publiée et sur `/reports` (LCP < 2,5 s, accessibilité ≥ 95) ; poids de la page d'accueil < 1 Mo
- [ ] T067 Dérouler `quickstart.md` de bout en bout ; `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ; E2E mobile et desktop
- [ ] T068 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` sur le diff de la branche ; corriger les points bloquants et relancer
- [ ] T069 Mettre à jour `docs/` (guide du trésorier si présent, §7 de la spec fonctionnelle si la traçabilité change) et ouvrir la PR `feat(015): rapports, subventions et transparence`

---

## Dépendances

- Phase 1 → Phase 2 → toutes les user stories.
- US1 (P1) : seulement les fondations. MVP.
- US2 (P1) : fondations (T005, T008) ; indépendante de US1 côté API ; sa carte s'insère dans la page de US1 (T020).
- US3 : dépend de US2 (subventions et rattachements).
- US4 : fondations seulement ; sa section s'insère dans la page de US1.
- US5 : dépend de US1 (bilan) ; utilise les exports existants de 013 et 022.
- US6 : fondations (T005, `Shares` de T015) ; les bailleurs cités supposent US2 ; la carte s'insère dans la page de US1.
- Finitions : après les stories retenues.

## Parallélisme

- Phase 2 : T004, T007, T008, T010, T011 en parallèle une fois T003 et T005 écrits.
- US1 : T013, T014 (tests) et T017, T018, T019 (composants `ui`) en parallèle.
- US2 : T023, T024, T025, T030 en parallèle ; T032 et T033 après T029.
- US6 : T047 à T051 et T056 en parallèle ; le site (T059 à T062) en parallèle de l'éditeur (T057, T058) une fois T054 livré.
- Côté équipe : API (`reports`) et front (`ui`, `admin`, `site`) en parallèle dès que le contrat est stable.

## Stratégie

1. MVP : Phases 1, 2 puis US1 → le bureau consulte le bilan au téléphone et sur ordinateur.
2. US2 puis US3 : suivi et rapport des bailleurs.
3. US4 et US5 : documents de l'assemblée générale.
4. US6 : transparence publique, publiée seulement quand le bureau le décide.
5. Commit par tâche ou groupe cohérent (`feat(015): …`, `test(015): …`) ; cocher les tâches ici et sur la carte Trello.
