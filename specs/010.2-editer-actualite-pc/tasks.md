# Tasks: Modifier une actualité avec aperçu en direct

## Phase 1 — Fondations

- [X] T001 [P] `ui-news-card` (test et axe) dans `web/projects/ui/src/lib/news-card/`, export `public-api.ts`, site enveloppé (FR-004)
- [X] T002 [P] API : photo exigée pour publier / programmer, `NewsValidation`, tests `NewsPublicationTests` (422 `coverId` à la publication, à la programmation et au `PUT` d'une programmée ; brouillon avec titre seul) (FR-001, FR-002, US1-2, US1-3, SC-002)

## Phase 2 — US1 Éditeur et aperçu (P1)

- [X] T003 [US1] Raison du blocage, arabe incomplet, carte d'aperçu : `web/projects/admin/src/app/pages/news/news-content.ts` et tests (US1-2 à US1-5, FR-003)
- [X] T004 [US1] Boîte « Aperçu » (article + partage) `pages/news/news-preview.ts` et test (US1-6)
- [X] T005 [US1] Éditeur refait `pages/news/news-editor.{ts,html}`, barre d'onglets masquée (`styles.css`) et tests (US1-1, FR-005, FR-006, FR-008)

## Phase 3 — US2 Statuts (P1)

- [X] T006 [US2] Bouton principal par statut et format, programmation, messages, brouillon d'une programmée ; tests dans `news-editor.spec.ts` (US2-1, US2-2, US2-3, US2-5, et US2-4 pour le brouillon d'une actualité en ligne) ; US2-6 (date passée) : `NewsScheduleTests` et E2E ; publication à l'heure : `NewsScheduleTests`

## Phase 4 — US3 Garde de sortie (P1)

- [X] T007 [US3] `canDeactivate` dans `app.routes.ts`, `beforeunload`, « Fermer » ; tests `news-route.spec.ts`, `news-editor.spec.ts` et E2E (US3-1, US3-2, FR-007)

## Phase 5 — Vérification

- [X] T008 E2E `web/e2e/news.spec.ts` et `widths.spec.ts` (écrits ; lancement hors de cette session)
- [X] T009 `./mvnw verify`, `npm run build && npm test`

Dépendances : T001 → T005 ; T003, T004 → T005 → T006, T007 → T008, T009.
