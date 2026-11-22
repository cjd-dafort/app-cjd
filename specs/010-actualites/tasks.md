# Tasks: Actualités

**Input**: `specs/010-actualites/` (spec.md, plan.md)

**Tests** : requis. Écrire chaque test avant son implémentation et le voir échouer.

## Format : `[ID] [P?] [Story] Description`

---

## Phase 1 : Setup

- [ ] T001 Ajouter « Actualité » au glossaire (`docs/glossary.md`)
- [ ] T002 [P] Créer le squelette du paquet `api/src/main/java/mr/cjd/site/news/` (`api/` et `internal/`)

## Phase 2 : Fondations

- [ ] T003 Migration Flyway `actualite` : statuts `BROUILLON`, `PROGRAMME`, `PUBLIE`, slug unique, contraintes de longueur (100 et 200 caractères), date programmée
- [ ] T004 [P] Test de migration : rejet d'un statut inconnu, d'un slug en doublon, d'un titre trop long
- [ ] T005 Test Modulith : `news` ne dépend de `media` que par son API publique

## Phase 3 : US1 — Rédiger et publier (P1)

### Tests US1

- [ ] T006 [P] [US1] Test d'intégration `NewsPublishIT` : publication → apparaît dans la liste publique, page `/fr/actualites/<slug>` (scénario 1)
- [ ] T007 [P] [US1] Test de rendu Markdown : gras, italique, listes, liens `https` autorisés ; HTML brut supprimé (scénario 2, FR-004)
- [ ] T008 [P] [US1] Test E2E `web/e2e/news-publish.spec.ts` au format mobile et desktop

### Implémentation US1

- [ ] T009 [US1] Entité et dépôt `Actualite` dans `api/src/main/java/mr/cjd/site/news/internal/`
- [ ] T010 [US1] Service de rédaction et publication : slug généré depuis le titre FR, figé après la première publication (edge case)
- [ ] T011 [US1] Rendu Markdown restreint côté serveur (liste blanche) dans `news/internal/`
- [ ] T012 [US1] API publique `GET /api/public/actualites?lang=&limite=` et `GET /api/public/actualites/{slug}?lang=` ; 404 si dépubliée
- [ ] T013 [US1] API admin `/api/admin/actualites` (CRUD) et `POST …/{id}/publier`, rôles Éditeur et Administrateur
- [ ] T014 [US1] Écran de rédaction bilingue dans `web/projects/admin/src/app/pages/news/` (mobile et PC)
- [ ] T015 [US1] Section « Actualités » sur l'accueil du site (3 dernières) et page par actualité (`web/projects/site/src/app/pages/news/`)
- [ ] T016 [US1] Libellés FR et AR dans `web/projects/site/src/i18n/` et `web/projects/admin/src/i18n/`

## Phase 4 : US2 — Programmer (P2)

- [ ] T017 [P] [US2] Test : date programmée dans le passé refusée (scénario 2)
- [ ] T018 [P] [US2] Test : actualité programmée publiée à la minute près (SC-003)
- [ ] T019 [US2] `POST …/{id}/programmer` et tâche planifiée `@Scheduled(cron = "0 * * * * *")` dans `news/internal/`

## Phase 5 : US3 — Partage WhatsApp et Facebook (P1)

- [ ] T020 [P] [US3] Test : balises Open Graph (titre, résumé, image 1200 × 630) présentes sur chaque page publiée (FR-005)
- [ ] T021 [US3] Aperçu de partage dans le backoffice (image, titre, résumé tels qu'affichés par WhatsApp)
- [ ] T022 [US3] Variante d'image 1200 × 630 via le module médias (SPEC 003)

## Phase 6 : Polish

- [ ] T023 Signaler les actualités sans traduction AR complète au tableau de bord (FR-006, SPEC 011)
- [ ] T024 Lancer `revue-spec`, `revue-securite` et `revue-a11y-rtl` sur le diff
