# Tasks: Caisse : comptes et opérations

**Input**: `specs/013-caisse/` (spec.md, plan.md)

**Tests** : requis. Écrire chaque test avant son implémentation et le voir échouer.

## Format : `[ID] [P?] [Story] Description`

---

## Phase 1 : Setup

- [ ] T001 Ajouter « Compte de trésorerie », « Opération », « Justificatif », « Contre-passation » au glossaire (`docs/glossary.md`) ; respecter ADR-0007
- [ ] T002 [P] Créer le squelette du paquet `api/src/main/java/mr/cjd/site/caisse/`

## Phase 2 : Fondations (bloquantes)

- [ ] T003 Migration Flyway : rôle `TRESORIER` sur `utilisateur` ; mise à jour des invitations et de la liste des utilisateurs (FR-012)
- [ ] T004 Migration Flyway `caisse` : `compte_tresorerie`, `categorie_operation`, `operation` (`montant > 0`, source ≠ destination), `justificatif`, `@Version` sur `operation`
- [ ] T005 Déclencheur SQL empêchant `UPDATE` et `DELETE` sur une opération validée (FR-006)
- [ ] T006 [P] Test d'immuabilité : modification et suppression d'une opération validée refusées, y compris en SQL direct (SC-004)
- [ ] T007 Règles de rôle : `/api/admin/caisse/**` → ADMIN ou TRESORIER ; validation → ADMIN seul (FR-005, FR-008)
- [ ] T008 [P] Test de rôle : Éditeur → 403 et anonyme → 401 sur toutes les routes caisse (SC-003)
- [ ] T009 Interface publique `caisse/api/` : enregistrer une recette de catégorie « cotisation » ; test Modulith

## Phase 3 : US1 — Comptes de trésorerie (P1)

- [ ] T010 [P] [US1] Test : création d'un compte à solde d'ouverture de 5 000 MRU, affiché sur l'écran Caisse (scénario 1 et 3)
- [ ] T011 [P] [US1] Test : désactivation d'un compte avec opérations, suppression refusée sans opération (scénario 4)
- [ ] T012 [US1] Comptes : `GET|POST /api/admin/caisse/comptes`, `PATCH /api/admin/caisse/comptes/{id}`, numéros Bankily et Masrvi rappelés depuis SPEC 002 (scénario 2)
- [ ] T013 [US1] Écran Caisse : liste des comptes et solde total en MRU, mobile et PC

## Phase 4 : US2 — Recettes (P1)

- [ ] T014 [P] [US2] Test : don de 2 000 MRU sur Bankily augmente le solde (scénario 1)
- [ ] T015 [P] [US2] Test : montant nul, négatif ou décimal refusé avec le message exact (scénario 2)
- [ ] T016 [P] [US2] Test : date future refusée (scénario 3)
- [ ] T017 [US2] `POST /api/admin/caisse/operations` pour les recettes ; catégorie « cotisation » non saisissable ici (scénario 4)

## Phase 5 : US3 — Dépenses avec justificatif (P1)

- [ ] T018 [P] [US3] Test : dépense « À valider », solde inchangé (scénario 1)
- [ ] T019 [P] [US3] Test : dépense sans justificatif refusée, message « Joignez un justificatif » (scénario 2)
- [ ] T020 [P] [US3] Test : justificatif de plus de 15 Mo ou de format non accepté refusé ; EXIF corrigé, GPS supprimé (edge cases)
- [ ] T021 [P] [US3] Test : visiteur non connecté reçoit 404 ou 403 sur un justificatif (scénario 4, FR-007)
- [ ] T022 [US3] `POST /api/admin/caisse/operations/{id}/justificatif` (multipart) et `GET /api/admin/caisse/justificatifs/{id}` (`Cache-Control: private, no-store`)
- [ ] T023 [US3] Saisie mobile : photo via `<input type="file" accept="image/*,application/pdf" capture>`, bouton « Réessayer » sans perte de saisie (scénario 3)

## Phase 6 : US4 — Validation (P1)

- [ ] T024 [P] [US4] Test : validation par l'administrateur, solde diminué, nom et date enregistrés (scénario 2)
- [ ] T025 [P] [US4] Test : rejet sans motif refusé ; rejet avec motif, solde inchangé (scénario 3)
- [ ] T026 [P] [US4] Test : un administrateur ne valide pas sa propre saisie ; « Une autre personne doit valider » (scénario 4)
- [ ] T027 [P] [US4] Test : trésorier reçoit 403 sur la validation, liste visible sans bouton (scénario 5)
- [ ] T028 [P] [US4] Test de concurrence : deux validations simultanées, une seule prise en compte, l'autre « Déjà traitée » (edge case, verrou optimiste)
- [ ] T029 [US4] `POST …/valider` et `POST …/rejeter` ; écran « Validation » avec aperçu du justificatif

## Phase 7 : US5 — Transferts (P1)

- [ ] T030 [P] [US5] Test : transfert de 10 000 MRU, somme des soldes inchangée, une transaction (scénario 1)
- [ ] T031 [P] [US5] Test : source identique à la destination refusée (scénario 2)
- [ ] T032 [P] [US5] Test : solde négatif → avertissement puis enregistrement après confirmation (scénario 3)
- [ ] T033 [US5] `POST /api/admin/caisse/transferts`

## Phase 8 : US6 — Journal et export (P1)

- [ ] T034 [P] [US6] Test : tri du plus récent au plus ancien et filtres période, compte, catégorie, type, statut (scénario 1)
- [ ] T035 [P] [US6] Test : export CSV des opérations filtrées (UTF-8 BOM, séparateur `;`) et inscription au journal (scénario 3, FR-011)
- [ ] T036 [US6] `GET /api/admin/caisse/operations` (filtres) et `GET /api/admin/caisse/operations/export.csv` en flux
- [ ] T037 [US6] Détail d'une opération : justificatif et historique (scénario 2)

## Phase 9 : US7 — Contre-passation (P2)

- [ ] T038 [P] [US7] Test : annulation d'une recette de 2 000 MRU, solde revenu à sa valeur précédente, originale marquée « Annulée » (scénario 1)
- [ ] T039 [P] [US7] Test : modification et suppression d'une opération validée impossibles (scénario 2)
- [ ] T040 [US7] `POST …/annuler` (contre-passation liée à l'originale, motif obligatoire) ; dépense modifiée par son auteur repasse « À valider » (scénario 3)

## Phase 10 : Polish

- [ ] T041 Test de propriété : solde = ouverture + recettes validées − dépenses validées ± transferts sur un jeu aléatoire (SC-002)
- [ ] T042 Test E2E `web/e2e/caisse-depense.spec.ts` : saisie d'une dépense au format mobile 390 px puis validation (SC-001)
- [ ] T043 Signaler les dépenses « À valider » au tableau de bord (SPEC 011)
- [ ] T044 Lancer `revue-spec`, `revue-securite` et `revue-a11y-rtl` sur le diff
