# Tasks: Modifier une action avec aperçu en direct

## Phase 1 — Fondations

- [ ] T001 Glossaire (`docs/glossary.md`) et contrat 006 (`specs/006-actions/contracts/actions-api.yaml`) à jour
- [ ] T002 Migration `V022_6__action_figures.sql` et `MigrationV022ActionFiguresTests` (FR-009, SC-005)
- [ ] T003 `ActionResult.value`, lecture de l'ancien JSON, validation à 3 chiffres (FR-002)
- [ ] T004 `ui-action-card` (test et axe), utilisée par le site (FR-003)

## Phase 2 — US1 Éditeur et aperçu (P1)

- [ ] T005 API : publication sans arabe, description française exigée, action masquée en arabe (FR-005, FR-006)
- [ ] T006 `ui-media-picker`, variante `controls`
- [ ] T007 Route unique `new` / `:id/edit`, liste masquée quand l'éditeur est ouvert, garde de sortie (FR-008)
- [ ] T008 Éditeur refait : langue, statut, raison, aperçu, avertissement arabe (US1-1 à US1-5, FR-007, FR-011)

## Phase 3 — US2 Mention et chiffres (P2)

- [ ] T009 API publique : mention et chiffres ensemble (US2-1)
- [ ] T010 Éditeur : trois chiffres FR / AR, erreurs par champ (US2-2)

## Phase 4 — US3 À la une (P2)

- [ ] T011 `PUT /api/admin/actions/{id}/featured`, journal, conflit, changement d'année, tests 401 / 403 (FR-001, FR-010)
- [ ] T012 Fiche : à la une, ordre, historique, suppression, « Publier » qui ouvre l'éditeur (US3-1, US3-2, FR-004)

## Phase 5 — Vérification

- [ ] T013 E2E `action-editor.spec.ts` ; parcours 006, 006.1, 006.2 et 003.1 et balayage des largeurs adaptés
- [ ] T014 `./mvnw verify`, `npm run build && npm test`, E2E affectés
- [ ] T015 Revues spec, sécurité, accessibilité et maquette ; PR ; CI verte

Dépendances : T002 → T003 → T005, T009, T011 ; T004 et T006 → T008 → T010 ; T011 → T012.
