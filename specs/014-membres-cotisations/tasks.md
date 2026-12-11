# Tasks: Membres et cotisations

**Input**: `specs/014-membres-cotisations/` (spec.md, plan.md, research.md, data-model.md, contracts/members-api.md, quickstart.md)

**Prérequis** : SPEC 013 (caisse) livrée. Lire les planches « BO Cotisations » (mobile et PC) et celles du registre dans l'artifact de maquette avant chaque écran ; si illisibles, le signaler et ne rien inventer.

**Tests** : requis (CLAUDE.md : chaque scénario d'acceptation devient un test). Écrire chaque test avant son implémentation et le voir échouer. Tests API sur le modèle de `api/src/test/java/mr/cjd/site/cashbook/` (Testcontainers).

**Organisation** : par user story. US1 → US2 → US3 → US4 (P1), puis US5 (P2).

## Format : `[ID] [P?] [Story] Description`

---

## Phase 1 : Setup

- [X] T001 [P] Déplacer `api/src/main/java/mr/cjd/site/settings/domain/PhoneNormalizer.java` vers `api/src/main/java/mr/cjd/site/common/PhoneNormalizer.java` (et son test vers `api/src/test/java/mr/cjd/site/common/`), mettre à jour les imports de `settings` et `messages` ; ajouter la saisie libre d'un numéro étranger : `+` suivi de 6 à 15 chiffres conservé tel quel
- [X] T002 [P] Créer le module `api/src/main/java/mr/cjd/site/members/package-info.java` (Javadoc : SPEC 014, dépend de `cashbook::api`, `auth::api`, `common`) avec les sous-paquets `api/`, `domain/`, `infra/`, `web/`

---

## Phase 2 : Fondations (bloquantes)

- [X] T003 Écrire `api/src/test/java/mr/cjd/site/migration/MigrationV014Tests.java` : contraintes de `data-model.md` (`status CHECK (status IN ('ACTIVE','FORMER'))`, `FORMER` ⇔ `left_at IS NOT NULL`, `UNIQUE (member_id, fiscal_year)` sur `due`, `custom_reason` NOT NULL si `custom_amount` non NULL, `due_payment.cash_transaction_id` UNIQUE, montants `> 0`, `fiscal_year` 2000–2100)
- [X] T004 Créer `api/src/main/resources/db/migration/V014__members_dues.sql` : `CREATE EXTENSION IF NOT EXISTS unaccent` ; tables `member` (`name` NOT NULL 1–120 caractères, `phone` NOT NULL sauf si `anonymized_at` est renseigné (`CHECK`), `email` NULL, `joined_on` NOT NULL, `status`, `left_at`, `notes` ≤ 1000 caractères, `anonymized_at`, `search_key` NOT NULL, `created_by`, `created_at`, `updated_at`, `version`), `due_scale` (PK `fiscal_year`, `amount` > 0, `deadline` dans l'exercice), `due`, `due_payment` (FK `cash_transaction`) ; index sur `search_key`, `phone`, `lower(email)` (non uniques)
- [X] T005 [P] Écrire `api/src/test/java/mr/cjd/site/cashbook/DueIncomesTests.java` : `record` crée une recette VALIDATED de catégorie système `DUE` ; `cancel` crée la contre-passation ; `isCancelled` ; deux recettes de même montant, même jour, même compte pour deux membres différents sont acceptées sans avertissement bloquant ; la saisie manuelle de la catégorie `DUE` reste refusée
- [X] T006 Créer l'interface `api/src/main/java/mr/cjd/site/cashbook/api/DueIncomes.java` (`UUID record(UUID accountId, LocalDate date, int amount, String label, UUID author)`, `void cancel(UUID transactionId, String reason, UUID author)`, `boolean isCancelled(UUID transactionId)`) et son implémentation dans `api/src/main/java/mr/cjd/site/cashbook/domain/DueIncomesService.java` en réutilisant `TransactionService` (même transaction que l'appelant : `@Transactional(propagation = MANDATORY)`) ; libellé `Cotisation <exercice> — <nom du membre>` et `Warning.DUPLICATE` confirmé d'office (research R1 bis) ; mettre à jour `api/src/main/java/mr/cjd/site/cashbook/package-info.java`
- [X] T007 [P] Entités JPA `api/src/main/java/mr/cjd/site/members/domain/Member.java`, `DueScale.java`, `Due.java`, `DuePayment.java` (`@Version`) et repositories dans `api/src/main/java/mr/cjd/site/members/infra/`
- [X] T008 [P] Énumérations `api/src/main/java/mr/cjd/site/members/domain/MemberStatus.java` (`ACTIVE`, `FORMER`) et `DueStatus.java` (`UNKNOWN_AMOUNT`, `UP_TO_DATE`, `PARTIAL`, `TO_PAY`, `LATE`) ; `api/src/main/java/mr/cjd/site/members/domain/MemberErrors.java` (messages FR)
- [X] T009 Autorisations `api/src/main/java/mr/cjd/site/members/infra/MembersAuthorizations.java` (modèle : `CashBookAuthorizations`) : `/api/admin/members/**` et `/api/admin/dues/**` → ADMIN ou TREASURER ; `PUT /api/admin/dues/scales/*`, `POST /api/admin/dues/payments/*/cancel`, `POST /api/admin/members/*/anonymize` → ADMIN
- [X] T010 Mettre à jour `api/src/test/java/mr/cjd/site/ModulesTests.java` : `members` ne dépend que de `cashbook::api`, `auth::api`, `common`

**Checkpoint** : `./mvnw verify` vert.

---

## Phase 3 : US1 — Tenir le registre des membres (P1) 🎯 MVP

**Test indépendant** : ajouter « Aminetou » avec son téléphone ; elle apparaît dans la liste des membres actifs.

### Tests
- [X] T011 [P] [US1] `api/src/test/java/mr/cjd/site/members/MemberRegistryTests.java` : création → statut ACTIVE ; téléphone normalisé ; doublon téléphone ou e-mail → 409 `DUPLICATE_CONTACT` avec `existingMemberId`, accepté avec `confirmedWarnings` ; passage FORMER renseigne `left_at` ; suppression avec paiement → 409 `HAS_PAYMENTS` ; suppression sans paiement → 204 ; nom arabe et accentué accepté ; chaque écriture publie `ActivityPerformed` sans téléphone ni e-mail
- [X] T012 [P] [US1] `api/src/test/java/mr/cjd/site/members/MembersAuthorizationTests.java` : Éditeur → 403 sur toutes les routes `/api/admin/members/**` et `/api/admin/dues/**` ; anonyme → 401 ; Trésorier → 403 sur barème, annulation, anonymisation
- [X] T013 [P] [US1] `web/projects/admin/src/app/pages/members/members-page.spec.ts` (Vitest) : filtre insensible à la casse et aux accents sans requête réseau ; téléphone obligatoire ; avertissement de doublon avec lien vers la fiche existante

### Implémentation
- [X] T014 [US1] `api/src/main/java/mr/cjd/site/members/domain/MemberService.java` : créer, modifier, passer « Ancien » / réactiver, supprimer (refus si paiements), calcul de `search_key` ; journal via `ActivityPerformed`
- [X] T015 [US1] `api/src/main/java/mr/cjd/site/members/web/MemberController.java` et `web/dto/` : `GET|POST /api/admin/members`, `GET|PATCH|DELETE /api/admin/members/{id}` selon `contracts/members-api.md`
- [X] T016 [P] [US1] `web/projects/admin/src/app/pages/members/members.service.ts` et `members.models.ts`
- [X] T017 [US1] `web/projects/admin/src/app/pages/members/members-page.ts` (+ `.html`) : liste en cartes sur mobile, tableau sur PC, recherche locale, pastilles Actif/Ancien ; composants de `web/projects/ui` (vérifier `ui/src/public-api.ts`)
- [X] T018 [US1] `web/projects/admin/src/app/pages/members/member-form.ts` (+ `.html`, `.spec.ts`) : ajout et modification, avertissement de doublon
- [X] T019 [US1] Routes `/members` dans `web/projects/admin/src/app/app.routes.ts` protégées par `roleGuard('TREASURER')` (comme `/cash`), et entrée « Membres » dans `web/projects/admin/src/app/layout/navigation.ts` (ADMIN, TREASURER) ; compléter `navigation.service.spec.ts`
- [X] T020 [P] [US1] `web/e2e/members.spec.ts` : scénario 1 du quickstart en mobile 390 px et desktop 1440 px, sans défilement horizontal

---

## Phase 4 : US2 — Fixer le barème de cotisation (P1)

**Test indépendant** : fixer le barème de l'exercice ; chaque membre actif a un montant dû.

### Tests
- [X] T021 [P] [US2] `api/src/test/java/mr/cjd/site/members/DueScaleTests.java` : barème appliqué à tous les actifs ; sans barème → `UNKNOWN_AMOUNT`, aucun `LATE` ; exception (`custom_amount` ≥ 0, motif obligatoire) remplace le barème ; changement de barème après paiements ne modifie pas les paiements
- [X] T022 [P] [US2] `web/projects/admin/src/app/pages/dues/due-scale-dialog.spec.ts` : repère `[MONTANT DE LA COTISATION À CONFIRMER]` ; formulaire réservé à l'Administrateur

### Implémentation
- [X] T023 [US2] `api/src/main/java/mr/cjd/site/members/domain/DueService.java` : barème (`deadline` proposée = début d'exercice `FiscalYear` + 30 jours) et exceptions (journalisées)
- [X] T024 [US2] `api/src/main/java/mr/cjd/site/members/web/DueController.java` : `GET|PUT /api/admin/dues/scales/{fiscalYear}`, `PUT|DELETE /api/admin/dues/{memberId}/{fiscalYear}/exception`
- [X] T025 [US2] `web/projects/admin/src/app/pages/dues/due-scale-dialog.ts` (+ `.html`) et `web/projects/admin/src/app/pages/dues/due-exception-dialog.ts` (+ `.html`, `.spec.ts`)

---

## Phase 5 : US3 — Enregistrer le paiement d'une cotisation (P1)

**Test indépendant** : paiement complet → « À jour » et recette « cotisation » en caisse.

### Tests
- [X] T026 [P] [US3] `api/src/test/java/mr/cjd/site/members/DuePaymentTests.java` : paiement → recette `DUE` dans la même transaction (échec caisse ⇒ aucun paiement) ; partiel → `PARTIAL` et reste ; paiements multiples additionnés ; excédent sans choix → 409 `OVERPAYMENT` (+ `remaining`), `CARRY_FORWARD` → deux paiements et deux recettes (accepté même sans barème de l'exercice suivant, qui reste `UNKNOWN_AMOUNT`), `KEEP` → un paiement ; annulation (ADMIN) → contre-passation et statut recalculé ; aucun paiement sans opération de caisse (SC-002 partiel)
- [X] T027 [P] [US3] `web/projects/admin/src/app/pages/dues/payment-form.spec.ts` : choix du compte, avertissement d'excédent, bouton d'annulation désactivé avec explication pour le Trésorier

### Implémentation
- [X] T028 [US3] `api/src/main/java/mr/cjd/site/members/domain/DuePaymentService.java` : `record` (crée `due` si absente, appelle `DueIncomes.record`), `cancel` (`DueIncomes.cancel`) ; journal
- [X] T029 [US3] Routes `POST /api/admin/dues/{memberId}/{fiscalYear}/payments` et `POST /api/admin/dues/payments/{id}/cancel` dans `DueController`
- [X] T030 [US3] `web/projects/admin/src/app/pages/dues/payment-form.ts` (+ `.html`) : saisie en moins d'une minute au téléphone (SC-001), montant entier MRU, date, compte de trésorerie
- [X] T031 [P] [US3] `web/e2e/dues-payment.spec.ts` : scénario 3 du quickstart en mobile et desktop, vérification de la recette dans l'écran Caisse

---

## Phase 6 : US4 — Suivre qui est à jour et relancer (P1)

**Test indépendant** : 10 actifs dont 3 sans paiement après la date limite → « 7 à jour · 3 en retard ».

### Tests
- [X] T032 [P] [US4] `api/src/test/java/mr/cjd/site/members/DueOverviewTests.java` : compteurs exacts sur le jeu de 10 membres ; `TO_PAY` avant la date limite, `LATE` après (`Clock` fixe) ; anciens exclus ; total encaissé = somme des recettes `DUE` non annulées de l'exercice en caisse (SC-002) ; export CSV (membre, statut, dû, payé, reste) journalisé
- [X] T033 [P] [US4] `web/projects/admin/src/app/pages/dues/dues-page.spec.ts` : lien `https://wa.me/222XXXXXXXX?text=` encodé, message prérempli en français depuis le fichier de libellés, aucun envoi automatique

### Implémentation
- [X] T034 [US4] `api/src/main/java/mr/cjd/site/members/infra/DueOverviewQuery.java` : requête agrégée unique (dû, payé, reste, statut par membre actif ; compteurs ; `collected`, `expected`, `amountKnown`)
- [X] T035 [US4] `GET /api/admin/dues?fiscalYear=&status=` et `GET /api/admin/dues/export.csv` (`common/CsvWriter`) dans `DueController`
- [X] T036 [US4] `web/projects/admin/src/app/pages/dues/dues-page.ts` (+ `.html`) : bandeau des compteurs, filtres en pastilles, liste en cartes (mobile) / tableau (PC), bouton « Relancer », export ; brancher la route `/dues` déjà présente dans `navigation.ts`, protégée par `roleGuard('TREASURER')`, via `web/projects/admin/src/app/app.routes.ts`
- [X] T037 [P] [US4] `web/e2e/dues.spec.ts` : scénario 4 du quickstart en mobile et desktop

---

## Phase 7 : US5 — Consulter l'historique d'un membre (P2)

**Test indépendant** : membre ayant payé deux exercices → deux blocs avec liens vers la caisse.

- [X] T038 [P] [US5] `api/src/test/java/mr/cjd/site/members/MemberHistoryTests.java` : `GET /api/admin/members/{id}` renvoie les paiements groupés par exercice avec `cashTransactionId` et état annulé
- [X] T039 [US5] Historique dans `MemberService` et le DTO de fiche
- [X] T040 [US5] `web/projects/admin/src/app/pages/members/member-detail.ts` (+ `.html`, `.spec.ts`) : blocs par exercice, lien vers `/cash/{id}`, actions « Ancien », supprimer ; mobile plein écran, PC panneau
- [X] T041 [P] [US5] Compléter `web/e2e/members.spec.ts` : scénario 5 du quickstart

---

## Phase 8 : Données personnelles, polish et transverse

- [X] T042 [P] `api/src/test/java/mr/cjd/site/members/MemberPrivacyTests.java` : anonymisation (nom « Membre anonymisé », téléphone, e-mail, notes NULL, paiements et recettes intacts, ADMIN seul) ; export JSON du membre journalisé ; aucune donnée de `member` dans `/api/public/**` ; aucun téléphone ni e-mail dans les journaux applicatifs (capture du logger)
- [X] T043 Implémenter `POST /api/admin/members/{id}/anonymize` et `GET /api/admin/members/{id}/export` dans `MemberService` / `MemberController` ; boutons dans `member-detail`
- [X] T044 [P] `api/src/main/java/mr/cjd/site/members/api/MemberDirectory.java` (`Optional<MemberSummary> find(UUID id)` → `(id, name, active)`, sans contact) et implémentation, pour la SPEC 021 ; test `api/src/test/java/mr/cjd/site/members/MemberDirectoryTests.java`
- [X] T045 [P] Données de démonstration : membres, barème et paiements fictifs dans `scripts/seed-demo.mjs` (marqués comme démonstration)
- [X] T046 [P] Ajouter les écrans Membres et Cotisations à `web/e2e/admin-lighthouse.spec.ts` (mobile 4G lente et desktop : LCP < 2,5 s, accessibilité ≥ 95) et vérifier SC-004 (200 membres filtrés < 1 s)
- [X] T047 Mettre à jour `docs/reference/specification-technique-cjd.md` (§7.1 modules et §8 modèle : `members`, `cashbook::api`)
- [ ] T048 Dérouler `specs/014-membres-cotisations/quickstart.md` (scénarios 1 à 7) ; `./mvnw verify`, `npm run build && npm test`, E2E
- [X] T049 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` sur le diff ; corriger les points bloquants

---

## Dépendances

- Setup → Fondations → US1 → US2 → US3 → US4 ; US5 après US3 ; Phase 8 après US4 (T044 possible dès les Fondations).
- US2 réutilise le registre (US1) ; US3 a besoin du barème (US2) ; US4 lit les paiements (US3).
- Dans chaque story : tests (échouent) → domaine → contrôleur → écrans → E2E.

## Parallélisme

```text
Phase 1 : T001 ∥ T002
Fondations : T005 ∥ T007 ∥ T008 (après T004)
US1 : T011 ∥ T012 ∥ T013, puis T016 ∥ T014
US3 : T026 ∥ T027
US4 : T032 ∥ T033
Polish : T042 ∥ T044 ∥ T045 ∥ T046
```

## Stratégie

**MVP** : Phases 1 à 3 (registre), qui débloque aussi la SPEC 021 avec T044. Puis US2 → US3 → US4 (cœur métier P1), US5, données personnelles et revues. Chaque écran est livré en mobile ET desktop.

## Écarts d'implémentation (front)

- T016 : un seul service `pages/dues/dues.service.ts` (et `dues.models.ts`) sert le registre et les cotisations, au lieu de `members.service.ts` séparé.
- T019 : pas d'entrée « Membres » dans la navigation ; le registre s'ouvre depuis l'écran Cotisations (bouton « Registre », comme « Voir tout le registre » de la maquette).
- T022 : le repère `[MONTANT DE LA COTISATION À CONFIRMER]` et la réservation du barème à l'administrateur sont testés dans `dues-page.spec.ts` ; la boîte s'appelle `scale-dialog`.
- T025 : l'exception (réduction ou exonération motivée) est un bloc dépliable de la fiche du membre, pas une boîte séparée.
- T027 / T030 : la boîte s'appelle `payment-dialog` ; l'annulation désactivée pour le trésorier est testée dans `member-detail.spec.ts`.
- T020, T031, T037, T041 : un seul fichier E2E `web/e2e/dues.spec.ts` (mobile et desktop) couvre registre, doublon, barème, encaissement et fiche.

## Reprise : cotisation mensuelle (la maquette fait foi, 2026-12-06)

- [X] T050 Migration `V014_1__monthly_dues.sql` (mensualité, `grace_days`, `member.category`) et `MigrationV014Tests`
- [X] T051 `DueService` : grille de 12 mois (`MonthState`), reste dû à ce jour, statuts `EXEMPT` / `PARTIAL` / `LATE`, filtre et export par catégorie ; tests API réécrits sur l'exercice précédent (tous les mois échus)
- [X] T052 [P] `ui-month-cell`, `ui-due-status` (Exempté), `ui-avatar` (tons de statut), jetons `neutral*`, `warning-line`, `muted`
- [X] T053 Écran Cotisations conforme aux planches BO-Mobile-Cotisations et BO-PC-Cotisations (KPI à ce jour, registre en grille, filtres Statut et Catégorie, « Encaisser » avec choix du membre) ; fiche membre avec grille ; catégorie dans le formulaire
- [X] T054 E2E `web/e2e/dues.spec.ts` (mobile + desktop) et `scripts/seed-demo.mjs` mis à jour
