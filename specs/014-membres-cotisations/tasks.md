# Tasks: Membres et cotisations

**Input**: `specs/014-membres-cotisations/` (spec.md, plan.md)

**Tests** : requis. Écrire chaque test avant son implémentation et le voir échouer.

## Format : `[ID] [P?] [Story] Description`

---

## Phase 1 : Setup

- [ ] T001 Ajouter « Membre », « Barème de cotisation », « Cotisation » au glossaire (`docs/glossary.md`)
- [ ] T002 [P] Créer le squelette du paquet `api/src/main/java/mr/cjd/site/membres/`

## Phase 2 : Fondations (bloquantes)

- [ ] T003 Migration Flyway : `membre`, `bareme_cotisation`, `cotisation`, `paiement_cotisation` (clé vers `operation`), extension `unaccent`
- [ ] T004 Interface publique `caisse/api/` utilisée par `membres` : enregistrement de la recette « cotisation » dans la même transaction (SPEC 013, US2.4)
- [ ] T005 Règles de rôle : `/api/admin/membres/**` et `/api/admin/cotisations/**` → ADMIN ou TRESORIER ; barème → ADMIN seul
- [ ] T006 [P] Test de rôle : Éditeur → 403 sur toutes les routes (SC-003)
- [ ] T007 [P] Test de non-fuite : aucune donnée membre dans `/api/public/**` ni dans les journaux (FR-007, SC-003)

## Phase 3 : US1 — Registre des membres (P1)

- [ ] T008 [P] [US1] Test : ajout de « Aminetou » avec téléphone, statut « Actif » (scénario 1)
- [ ] T009 [P] [US1] Test : doublon de téléphone ou d'e-mail, avertissement avec lien vers la fiche existante (scénario 2)
- [ ] T010 [P] [US1] Test : recherche par nom ou téléphone sans accents ni casse (edge case)
- [ ] T011 [P] [US1] Test : membre « Ancien » sorti des cotisations à venir ; suppression refusée s'il a des paiements (scénarios 4 et 5)
- [ ] T012 [US1] `GET|POST /api/admin/membres`, `GET|PATCH /api/admin/membres/{id}`, normalisation du téléphone à 8 chiffres (SPEC 002)
- [ ] T013 [US1] Écran registre : recherche en direct, liste en cartes (mobile) et tableau (PC)

## Phase 4 : US2 — Barème (P1)

- [ ] T014 [P] [US2] Test : barème fixé pour l'exercice, montant dû pour chaque membre actif (scénario 1)
- [ ] T015 [P] [US2] Test : sans barème, repère `[MONTANT DE LA COTISATION À CONFIRMER]` et aucun statut « en retard » (scénario 2)
- [ ] T016 [US2] `GET|PUT /api/admin/cotisations/bareme/{exercice}` ; exception motivée par membre (scénario 3)

## Phase 5 : US3 — Paiements (P1)

- [ ] T017 [P] [US3] Test : paiement complet, statut « À jour », recette « cotisation » créée dans la caisse (scénario 1, SC-002)
- [ ] T018 [P] [US3] Test : paiement partiel, statut « Partiel » et reste à payer (scénario 2)
- [ ] T019 [P] [US3] Test : paiement supérieur, proposition de lier l'excédent à l'exercice suivant (scénario 3)
- [ ] T020 [P] [US3] Test : annulation crée la contre-passation et recalcule le statut (scénario 4)
- [ ] T021 [US3] `POST /api/admin/cotisations/{id}/paiements` et `POST /api/admin/cotisations/paiements/{id}/annuler`, dans une seule transaction

## Phase 6 : US4 — Suivi et relance (P1)

- [ ] T022 [P] [US4] Test : 10 membres dont 3 sans paiement → « 7 à jour · 3 en retard » (scénario 1)
- [ ] T023 [P] [US4] Test : le total encaissé égale la somme des recettes « cotisation » de l'exercice (SC-002)
- [ ] T024 [US4] `GET /api/admin/cotisations?exercice=&statut=` (requête agrégée unique pour les compteurs)
- [ ] T025 [US4] Lien « Relancer » `https://wa.me/{numéro}?text=` avec message prérempli dans les fichiers de traduction, sans envoi automatique (FR-006)
- [ ] T026 [US4] Export CSV (membre, statut, dû, payé, reste) inscrit au journal (scénario 3)

## Phase 7 : US5 — Historique d'un membre (P2)

- [ ] T027 [P] [US5] Test : paiements listés par exercice avec lien vers l'opération de caisse
- [ ] T028 [US5] Fiche membre : historique par exercice

## Phase 8 : Polish

- [ ] T029 Test de charge : registre de 200 membres filtré en moins d'une seconde (SC-004)
- [ ] T030 Test E2E `web/e2e/cotisations.spec.ts` au format mobile et desktop
- [ ] T031 Lancer `revue-spec`, `revue-securite` et `revue-a11y-rtl` sur le diff
