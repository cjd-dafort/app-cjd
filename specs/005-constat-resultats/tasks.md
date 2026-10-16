---

description: "Tâches de la SPEC 005 — Constat et résultats"
---

# Tasks: Constat et résultats

**Input**: documents de `/specs/005-constat-resultats/` — plan.md, spec.md, research.md (R-xx), data-model.md, contracts/findings-api.yaml, quickstart.md

**Prerequisites**: constitution v1.2.0 ; SPEC 001 à 004 et 016/017/019 livrées (`PublishableContent`, `BilingualText`, `InputNormalizer`, `PreviewToken`, `HeroIntegrationTest`, `ui-counted-field`, coque du backoffice, helpers E2E `FORMATS` / `WIDTHS` / `expectNoHorizontalScroll`)

**Tests**: INCLUS (principe IX). Chaque test est écrit avec ou avant son implémentation ; table scénarios → tests dans `quickstart.md`.

**Organization**: par user story ; US1 (MVP) livre le cycle complet sur titre, texte et chiffres de départ.

## Format: `[ID] [P?] [Story] Description`

- **[P]** : parallélisable ; **[Story]** : US1 à US4
- Abréviations : `site/` = `api/src/main/java/mr/cjd/site/`, `test/` = `api/src/test/java/mr/cjd/site/`, `admin/` = `web/projects/admin/src/app/`, `site-web/` = `web/projects/site/src/`
- Identifiants en anglais (ADR-0008), commentaires et messages en français

## Phase 1: Setup

- [X] T001 Compléter `docs/glossary.md` avec les termes de R-02 (`explanation`, `KeyFigure`, `ExamResult`, `admitted`, `total`, `toConfirm`, `value`, `label`, `moveUp` / `moveDown`)
- [X] T002 [P] `api/src/main/resources/application.yml` : ajouter `findings-public` à `spring.cache.cache-names`

## Phase 2: Foundational (bloque toutes les stories)

- [X] T003 Migration `api/src/main/resources/db/migration/V005__findings.sql` selon data-model.md (contraintes de longueur, tableaux `jsonb` bornés, FK `users`, ligne `id = 1` en `DRAFT` sans contenu) + `test/content/MigrationV005Tests.java` (ligne unique, contraintes refusent un 3ᵉ chiffre / 9ᵉ résultat, un titre de 141 caractères)
- [X] T004 Records `site/content/domain/KeyFigure.java`, `ExamResult.java`, `FindingsContent.java` (valeurs vides normalisées, `empty()`, `emptyArFields()`, `toConfirmCount()`) + tests unitaires `test/content/domain/FindingsContentTests.java`
- [X] T005 Entité `site/content/domain/Findings.java` (étend `PublishableContent` : `contentPublished`, `workingVersion`, `hasDraft`, `saveDraft`, `publish`) + `site/content/infra/FindingsRepository.java` (`readUnique`) + tests unitaires des transitions `test/content/domain/FindingsTests.java`
- [X] T006 `PreviewToken` à finalité (R-04) : `create(purpose, expiration)`, `verify(token, purpose)` ; adapter `HeroService` (`"hero"`) et ses tests ; nouveau test : un jeton `findings` est refusé par l'accroche et inversement (`test/content/infra/PreviewTokenTests.java`)
- [X] T007 `site/content/domain/FindingsValidation.java` (normalisation + règles d'enregistrement + règles de publication, R-05) + `test/content/domain/FindingsValidationTests.java` (limites, caractères, bornes de liste, admis > total, total 0, valeur manquante, champs FR requis à la publication, chemins de champ)
- [X] T008 `site/content/domain/FindingsService.java` (lecture, `save`, `publish`, `linkPreview`, conflit 409 relu en base, journal `findings.saved` / `findings.published`), `PublishedFindings`, `site/content/infra/FindingsCache.java`, `site/content/infra/FindingsAuthorizations.java` (ADMIN au niveau URL)
- [X] T009 API publique : `site/content/api/FindingsApi.java` (`display(lang, preview)`, `toConfirmCount()`), `FindingsDisplay.java` (filtré par langue, R-06), `site/content/web/PublicFindingsController.java`
- [X] T010 API d'administration : `site/content/web/FindingsAdminController.java` + DTO `FindingsAdmin`, `FindingsInput`, `FindingsPublicationResult` (`GET`, `PUT`, `POST /publish`, `GET /preview`)
- [X] T011 Base de tests `test/content/FindingsIntegrationTest.java` (étend la base de la 004) ; `FindingsAuthorizationsTests` (401 sans session, 403 éditeur sur les 4 routes, 403 avant lecture d'un corps invalide) ; `FindingsContractTests` (forme JSON = contrat)
- [X] T012 [P] Front admin : `admin/pages/findings/findings.models.ts` + `findings.service.ts` (lecture, enregistrement, publication, aperçu, conflit, erreurs de champ, en réutilisant `conflictDe` / `errorsFields` de la 004 déplacés si besoin dans `admin/shared/`) + `findings.contract.spec.ts`, `findings.service.spec.ts`
- [X] T013 [P] Front site : `site-web/app/findings/findings.models.ts` (`FindingsDisplay`, `DISPLAY_EMPTY`), `findings.service.ts` (transfert SSR sauf aperçu), `findings.resolver.ts` (repli vide si API injoignable) + specs et test de contrat
- [X] T014 Composants partagés du backoffice (R-09) dans `admin/shared/` : `bo-publish-bar`, `bo-publication-status`, `bo-confirm-dialog`, chacun avec test Vitest et test axe ; `admin/pages/home-page/` les adopte sans changer ses identifiants ; tous les tests de `home-page` restent verts

**Checkpoint** : `./mvnw verify` et `npm test` verts ; l'API du constat répond, rien n'est encore visible.

## Phase 3: User Story 1 — Titre, texte et chiffres de départ (P1) 🎯 MVP

- [X] T015 [US1] Tests API : `FindingsSaveTests` (enregistrer ne change pas le site, US1-1, US1-5), `FindingsPublicationTests` (publier → site à jour, 409 sans brouillon, 422 sans titre FR, US1-2), `FindingsPreviewTests` (jeton `findings` → version de travail et `no-store`, accroche publiée, jeton invalide ignoré, US1-4), `FindingsCacheTests` (cache vidé après validation, FR-013)
- [X] T016 [US1] Écran `admin/pages/findings/findings.ts` + `.html` : en-tête (`bo-publication-status`), titre et texte en `ui-counted-field`, section « Chiffres de départ » (0 à 2, ajout désactivé avec « 2 maximum », suppression), mobile en cartes avec onglets Français / العربية, desktop en tableau (Valeur | Libellé français | Libellé arabe) via le signal `wide` ; `bo-publish-bar` (Aperçu, Enregistrer, Publier) ; erreurs sous les champs et focus sur la première
- [X] T017 [US1] Route `findings` dans `admin/app.routes.ts` (`roleGuard('ADMIN')`) ; `admin/layout/navigation.ts` : `findings` → `delivered: true`, `roles: ADMIN`
- [X] T018 [US1] Tests Vitest de l'écran `admin/pages/findings/findings.spec.ts` (US1-1 à US1-4 : enregistrement, bouton désactivé à 2, aperçu ouvre l'URL, publication) en mobile et desktop + `findings.a11y.spec.ts` (axe, deux largeurs)
- [X] T019 [US1] Bloc `site-web/app/components/findings/findings.ts` (`cjd-findings`, `id="findings"`) : titre, grands chiffres, texte, lien « Voir toutes nos actions » (`#actions`) ; repères si titre / texte vides ; bloc des chiffres masqué s'il est vide ; maquettes `Main`, `Desktop`, `Mobile-AR`, `Desktop-AR`
- [X] T020 [US1] Directive `site-web/app/components/findings/count-up.directive.ts` (R-07 : navigateur seulement, à l'entrée dans l'écran, rien si mouvement réduit) et effet « slam » CSS (`motion-safe`) ; tests Vitest (valeur finale rendue, mouvement réduit, valeur non numérique)
- [X] T021 [US1] Intégration : resolver `findings` dans `site-web/app/app.routes.ts`, `cjd-findings` sous l'accroche dans `pages/home/home.ts`, bandeau d'aperçu et `noindex` si l'un des deux blocs est en aperçu ; clés `findings.*` dans `site-web/i18n/fr.json` **et** `ar.json` (R-12) ; tests du bloc (`findings.spec.ts`, `a11y.spec.ts` FR et AR) et de la page

**Checkpoint** : US1 utilisable de bout en bout.

## Phase 4: User Story 2 — Premiers résultats (P1)

- [X] T022 [US2] Tests API : ajout / suppression / ordre des résultats conservés (`FindingsSaveTests`), affichage public dans l'ordre (`FindingsDisplayTests`), 9ᵉ résultat refusé, admis > total refusé (US2-1 à US2-5)
- [X] T023 [US2] Écran : section « Premiers résultats » (cartes mobile : Admis / Sur / Libellé ; tableau desktop : poignée, Admis, Sur, Libellé FR, Libellé AR, Supprimer), ajout désactivé à 8 (« 8 maximum »), erreur « Le nombre d'admis ne peut pas dépasser le total » sous le champ
- [X] T024 [US2] Réordonnancement (R-08) : CDK `cdkDropList` sur les lignes desktop (et appui long sur mobile), boutons « Monter » / « Descendre » pour résultats et chiffres de départ, annonce `aria-live` ; tests Vitest (boutons, clavier, `moveItemInArray` après dépôt)
- [X] T025 [US2] Site : liste « Les premiers résultats » (nombre compté, « / total », libellé) masquée sans résultat ; tests du bloc

## Phase 5: User Story 3 — Chiffres à confirmer (P1)

- [X] T026 [US3] Tests API : affichage `toConfirm`, `toConfirmCount` dans `FindingsAdmin`, `FindingsDashboardCountTests` (`FindingsApi.toConfirmCount()` sur la version publiée, FR-009)
- [X] T027 [US3] Écran : case « À confirmer » par résultat, carte / ligne surlignée (`border-warning`, fond `warning-bg`) avec le message « Nombre d'admis à confirmer avant publication », pastille « N à confirmer » dans l'en-tête ; confirmation de publication (`bo-confirm-dialog`) listant les résultats à confirmer et les champs arabes vides ; tests Vitest (US3-2, US3-3)
- [X] T028 [US3] Site : `[57] / 73` sans animation, texte pour lecteur d'écran `findings.toConfirm` ; tests (US3-1)

## Phase 6: User Story 4 — Savoir où en est la section (P2)

- [X] T029 [US4] Tests API : `FindingsStateTests` (Brouillon, Publié, Modifications non publiées, auteur et date), `IncompleteArabicFindingsTests` (`emptyArFields`, élément sans libellé AR absent de `/ar`), `FindingsAuditLogTests` (une entrée par enregistrement et publication), `FindingsConcurrencyTests` (409 avec auteur)
- [X] T030 [US4] Écran : message « le site affiche encore des repères » tant que rien n'est publié, ligne « Modifié par… », bandeau de conflit avec « Recharger la page » ; tests Vitest (US4-1 à US4-5)

## Phase 7: Polish & transversal

- [X] T031 E2E `web/e2e/findings.spec.ts` en mobile **et** desktop : parcours P1 (saisie, admis > total, réordonner, à confirmer, aperçu, publication, vérification sur `/fr` et `/ar`) ; ajout de `/findings` au balayage `web/e2e/widths.spec.ts`
- [X] T032 [P] Mettre à jour la spec technique si besoin (diagramme du module `content`) et `docs/reference/specification-fonctionnelle-cjd.md` §7 (rien à changer si les planches sont conformes) ; signaler à la maquette l'absence du champ « texte d'explication » (`docs/design/demande-conception.md` s'il existe)
- [X] T033 `./mvnw spotless:apply verify` ; `npm run format && npm run build && npm test` ; E2E ; Lighthouse sur la page d'accueil (deux profils)
- [X] T034 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` sur le diff ; corriger les points bloquants ; PR

## Dépendances

- Phase 2 bloque tout. T004 → T005 → T008 → T009/T010 → T011. T006 et T007 parallèles à T005. T012, T013, T014 parallèles entre eux après T010 (contrat figé).
- US1 → US2 → US3 sur le même écran et le même bloc (fichiers partagés) ; US4 peut suivre US1.
- Phase 7 après toutes les stories.

## Stratégie de mise en œuvre

MVP = phases 1 à 3 ; puis US2, US3, US4 ; commit par groupe cohérent (`feat(005): …`), vérification verte avant chaque commit.
