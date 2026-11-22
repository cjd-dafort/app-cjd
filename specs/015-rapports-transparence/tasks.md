# Tasks: Rapports, subventions et transparence

**Input**: `specs/015-rapports-transparence/` (spec.md, plan.md)

**Tests** : requis. Écrire chaque test avant son implémentation et le voir échouer.

## Format : `[ID] [P?] [Story] Description`

---

## Phase 1 : Setup

- [ ] T001 Ajouter « Subvention », « Rattachement », « Synthèse publique », « Bilan d'exercice » au glossaire (`docs/glossary.md`)
- [ ] T002 [P] Créer le squelette du paquet `api/src/main/java/mr/cjd/site/rapports/`

## Phase 2 : Fondations (bloquantes)

- [ ] T003 Migration Flyway : `subvention`, `rattachement_operation` (table séparée, aucune modification d'`operation`), `synthese_publique` (`jsonb`), index `(exercice, statut, categorie_id)`
- [ ] T004 Règles de rôle : `/api/admin/subventions/**` et `/api/admin/rapports/**` → ADMIN ou TRESORIER ; publication → ADMIN seul (FR-001)
- [ ] T005 [P] Test de rôle : Éditeur → 403 sur toutes les routes (FR-001)
- [ ] T006 [P] Test de non-fuite : aucune donnée nominative ni justificatif dans `/api/public/transparence` (FR-007, SC-003)

## Phase 3 : US1 — Subventions (P2)

- [ ] T007 [P] [US1] Test : subvention de 500 000 MRU, recette de 250 000 et dépense de 80 000 → reçu 250 000, utilisé 80 000 (scénario 1)
- [ ] T008 [P] [US1] Test : rattachement après coup d'une opération validée, montant et justificatif inchangés, rattachement tracé (scénario 2, FR-003)
- [ ] T009 [P] [US1] Test : dépassement affiché « Dépassement de N MRU » (scénario 3)
- [ ] T010 [US1] `GET|POST /api/admin/subventions`, `GET|PUT /api/admin/subventions/{id}`, `PUT /api/admin/operations/{id}/rattachement`
- [ ] T011 [US1] Convention en PDF dans `prive/`, lecture réservée à ADMIN et TRESORIER (scénario 4)
- [ ] T012 [US1] Écran subventions mobile et PC avec reçu, utilisé et reste

## Phase 4 : US2 — Bilan d'exercice (P2)

- [ ] T013 [P] [US2] Test : totaux égaux à un calcul fait à la main sur un jeu connu (scénario 1, SC-001)
- [ ] T014 [P] [US2] Test : dépenses « À valider » signalées et exclues des totaux (scénario 2)
- [ ] T015 [P] [US2] Test : annulations et contre-passations neutralisées ; originale listée « Annulée » (edge case, FR-005)
- [ ] T016 [US2] `GET /api/admin/rapports/bilan?exercice=` (agrégats `GROUP BY` sur opérations validées non annulées)
- [ ] T017 [US2] Export CSV (UTF-8 BOM, `;`) et feuille `@media print` pour l'assemblée générale (scénario 3, FR-004)

## Phase 5 : US3 — Rapport par subvention (P2)

- [ ] T018 [P] [US3] Test : opérations rattachées, justificatifs référencés, totaux par catégorie (scénario 1)
- [ ] T019 [US3] `GET /api/admin/rapports/subvention/{id}` et export CSV et imprimable (scénario 2)

## Phase 6 : US4 — Cotisations (P2)

- [ ] T020 [P] [US4] Test : compteurs et totaux de l'exercice ; « Version publique » sans aucun nom (scénarios 1 et 2)
- [ ] T021 [US4] `GET /api/admin/rapports/cotisations?exercice=` et `…/export.csv`

## Phase 7 : US5 — Synthèse publique (P2)

- [ ] T022 [P] [US5] Test : aperçu signalé « Aperçu — non publié » ; publication visible sur `/fr` et `/ar` dans la minute (scénarios 2 et 3)
- [ ] T023 [P] [US5] Test : dépublication, section absente, sitemap sans entrée (scénarios 4 et SC-004)
- [ ] T024 [P] [US5] Test : synthèse figée, inchangée après modification des opérations (scénario 5, FR-006)
- [ ] T025 [P] [US5] Test : sans texte AR, section masquée sur `/ar` (scénario 6)
- [ ] T026 [P] [US5] Test : `GET /api/public/transparence?lang=` renvoie 404 sans synthèse, cache 60 secondes (FR-008)
- [ ] T027 [US5] `GET|PUT /api/admin/transparence`, `POST …/publier`, `POST …/depublier` ; publication figée dans une transaction
- [ ] T028 [US5] Section « Transparence » du site, rendue seulement si l'API répond 200 (`web/projects/site/`)

## Phase 8 : Polish

- [ ] T029 Journal d'activité pour chaque création, rattachement, export, publication et dépublication (FR-009)
- [ ] T030 Test E2E `web/e2e/rapports.spec.ts` au format mobile et desktop, impression comprise
- [ ] T031 Lancer `revue-spec`, `revue-securite` et `revue-a11y-rtl` sur le diff
