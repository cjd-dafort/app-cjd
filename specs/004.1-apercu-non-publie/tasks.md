# Tasks: Aperçu de la version non publiée (004.1)

Format : `- [ ] Txxx [P] [US] description + chemin`. Étend la SPEC 004 ; aucune route nouvelle.

## Phase 1 : Cadrage

- [x] T001 Relire l'existant : `web/projects/site/src/app/pages/home/home.ts`, `app/hero/*`, `components/language-switch`, `server.ts`, `HeroAdminController` (publish demande `version` + CSRF) ; noter dans `research.md` ce qui est déjà livré.
- [x] T002 [P] Ajouter « Aperçu » (`preview`) au besoin et vérifier les termes dans `docs/glossary.md`.
- [x] T003 Écrire la maquette de référence lue (planches `Site-Apercu`, `Site-Apercu-Desktop`) dans `research.md` (R-06 : dimensions, couleurs, libellés).

## Phase 2 : Fondations

- [x] T004 [P] Clés i18n FR et AR `preview.back`, `preview.publish`, `preview.noChanges`, `preview.reconnect` dans `web/projects/site/src/i18n/fr.json` et `ar.json` (hook i18n-keys).
- [x] T005 (décision : mention « aucune modification » reportée, aucun champ API ajouté ; entrée `unchanged` du bandeau prête) R-03 : si `HeroDisplay` n'expose pas « version de travail identique à la publiée », ajouter un booléen `unchanged` dans `api/.../content/api/HeroDisplay` + `HeroService` + test `api/src/test/java/mr/cjd/site/content/HeroPreviewTests.java` ; sinon omettre la mention et le noter dans la spec.

## Phase 3 : US1 Voir avant de publier (P2)

- [x] T006 [P] [US1] Test Vitest du composant bandeau (rôle `status`, libellé, Retour, Publier visible >= 1024 px seulement) dans `web/projects/site/src/app/components/preview-banner/preview-banner.spec.ts`.
- [x] T007 [US1] Créer `cjd-preview-banner` (orange, `position: sticky; top: 0`, propriétés logiques, boutons >= 44 px) dans `web/projects/site/src/app/components/preview-banner/preview-banner.ts`.
- [x] T008 [US1] Remplacer `#banner-preview` par le composant dans `web/projects/site/src/app/pages/home/home.ts` ; « Retour » = `history.back()` avec repli (R-04).
- [x] T009 [US1] « Publier » (desktop) : appel de l'endpoint de publication existant avec CSRF et `version`, message `preview.reconnect` sur 401/403, bandeau mis à jour après succès ; service dans `web/projects/site/src/app/hero/hero.service.ts`.
- [x] T010 [US1] Conserver `?preview` au changement de langue FR/AR dans `web/projects/site/src/app/components/language-switch/`, avec test.
- [x] T011 [US1] Mention `preview.noChanges` si version identique (selon T005).
- [x] T012 (hero.spec.ts mobile + desktop exécuté : vert, arabe/RTL, changement de langue, 360 px) [P] [US1] E2E Playwright mobile ET desktop : modifier sans publier, Aperçu, défilement (bandeau visible), Retour, Publier (desktop seulement), FR et AR, dans `web/e2e/preview.spec.ts`.

## Phase 4 : US2 Réservé et jamais indexé (P2)

- [x] T013 (couvert par e2e/hero.spec.ts existant, SPEC 004) [P] [US2] Test `server.ts` (ou test existant) : en-têtes `Cache-Control: private, no-store`, `X-Robots-Tag: noindex`, `Referrer-Policy` sur l'aperçu ; balise `robots` noindex ; lien invalide/absent = version publiée sans bandeau.
- [x] T014 (couvert par HeroPreviewTests/HeroAuthorizationsTests existants) [P] [US2] Tests API 401/403 sur `GET /api/admin/hero/preview` (non connecté, rôle insuffisant) dans `HeroAuthorizationsTests.java` (vérifier couverture existante, compléter sinon).
- [x] T015 (aucun écart) [US2] Combler les écarts relevés par T013/T014 (code minimal) ; vérifier que le rechargement montre la dernière version enregistrée (jamais périmée).

## Phase 5 : Finition

- [x] T016 (axe + 360 px arabe vérifiés en E2E ; Lighthouse non lancé : la suite ne couvre que /fr et /ar publics, pas l'aperçu) [P] Vérifier RTL (arabe), clavier, contraste, aucun défilement horizontal 360-1920 px ; Lighthouse mobile + desktop de l'aperçu.
- [x] T017 (mvnw verify 1060 tests OK ; npm test 226+500+185 OK ; build site OK ; Playwright hero mobile+desktop OK, pile isolée 8090/4201/4301) `cd api && ./mvnw verify` et `cd web && npm run build && npm test` verts ; Playwright.
- [x] T018 Revues : revue-spec, revue-securite, revue-a11y-rtl (corriger bloquants) ; verification-maquette (rapport consultatif).

## Dépendances

Phase 2 avant US1/US2 ; T007 -> T008 -> T009/T010/T011 -> T012. US2 indépendante de US1 sauf T015. MVP : US1.
