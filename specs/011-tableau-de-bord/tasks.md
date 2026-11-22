# Tasks: Tableau de bord et journal d'activité

**Input**: `specs/011-tableau-de-bord/` (spec.md, plan.md)

**Tests** : requis. Écrire chaque test avant son implémentation et le voir échouer.

## Format : `[ID] [P?] [Story] Description`

---

## Phase 1 : Setup

- [ ] T001 Ajouter « Journal d'activité » et « À faire » au glossaire (`docs/glossary.md`)
- [ ] T002 [P] Créer le squelette du paquet `api/src/main/java/mr/cjd/site/dashboard/`

## Phase 2 : Fondations

- [ ] T003 Migration Flyway `journal_activite` : auteur, action, objet, date, index sur la date
- [ ] T004 Interface publique d'enregistrement d'activité `dashboard/api/` ; test Modulith (aucun accès direct aux tables des autres modules)
- [ ] T005 Règle de conservation : 24 mois sauf activités financières (`[À CONFIRMER]`, hypothèse 10 ans), test de purge

## Phase 3 : US1 — Voir ce qui demande mon attention (P1)

### Tests US1

- [ ] T006 [P] [US1] Test `TodoListIT` : 3 messages nouveaux et 1 traduction manquante → 4 éléments (scénario 1)
- [ ] T007 [P] [US1] Test `TodoRoleIT` : Éditeur sans paramètres ni finance ; Trésorier sans contenu éditorial (scénario 2 et 3)
- [ ] T008 [P] [US1] Test « Tout est à jour » quand la liste est vide (scénario 4)
- [ ] T009 [P] [US1] Test E2E `web/e2e/dashboard-todo.spec.ts` au format mobile et desktop

### Implémentation US1

- [ ] T010 [US1] Requête agrégée « À faire » dans `dashboard/internal/`, filtrée par rôle côté API (FR-001)
- [ ] T011 [US1] Endpoint `GET /api/admin/tableau-de-bord` (une seule requête, FR-005)
- [ ] T012 [US1] Écran tableau de bord mobile (barre d'onglets) et PC (menu latéral), liste « À faire » avec liens directs
- [ ] T013 [US1] Libellés FR et AR dans `web/projects/admin/src/i18n/`

## Phase 4 : US2 — Suivre l'activité (P2)

- [ ] T014 [P] [US2] Test : les 10 dernières activités, de la plus récente à la plus ancienne (scénario 1)
- [ ] T015 [US2] Fil d'activité (« Dialla a publié … · il y a 2 h ») avec dates relatives en français (FR-004) dans `web/projects/ui/`
- [ ] T016 [US2] Brancher les modules existants à l'interface d'enregistrement (SPEC 006, 007, 008, 010)

## Phase 5 : US3 — Raccourcis (P2)

- [ ] T017 [US3] Boutons « Nouvelle action » et « Actualité » qui ouvrent le formulaire de création

## Phase 6 : Polish

- [ ] T018 [US2] Journal consultable par l'administrateur, filtres par date et auteur
- [ ] T019 Lancer `revue-spec`, `revue-securite` et `revue-a11y-rtl` sur le diff
