# Tasks: Actualités (SPEC 010)

**Input**: `specs/010-actualites/` — plan.md, spec.md, research.md, data-model.md, contracts/news-api.yaml, quickstart.md
**Tests**: obligatoires (CLAUDE.md : chaque scénario d'acceptation devient un test ; E2E mobile 390 px ET desktop 1440 px).
**Chemins** : API `api/src/main/java/mr/cjd/site/` (tests `api/src/test/java/mr/cjd/site/`) ; front `web/projects/` ; E2E `web/e2e/`.

## Phase 1: Setup

- [X] T001 Lire avec l'outil Artifact les planches « Actualités » (BO-Mobile-*, BO-PC-*, section et page du site) et noter dans `specs/010-actualites/research.md` (section R10) les écarts ; à défaut, utiliser `docs/design/` et le signaler
- [X] T002 [P] Ajouter au glossaire `docs/glossary.md` : Programmé → `SCHEDULED`, Programmer → `schedule`, Slug → `slug`, Couverture → `cover`, Date affichée → `displayDate`, Aperçu de partage → `sharePreview`
- [X] T003 [P] Ajouter la dépendance `org.commonmark:commonmark` (BSD-2) dans `api/pom.xml`, justification dans le message de commit (research R2)

## Phase 2: Foundational

- [X] T004 Créer `api/src/main/resources/db/migration/V010__news.sql` : table `news` (id uuid PK, slug text UNIQUE NOT NULL, display_date date NOT NULL, title_fr/title_ar text `char_length ≤ 100` avec title_fr NOT NULL, summary_fr/summary_ar `≤ 200`, body_fr/body_ar text, cover_media_id uuid NULL FK media, status CHECK IN ('DRAFT','SCHEDULED','PUBLISHED','PUBLISHED_MODIFIED'), draft jsonb NULL, published_by uuid NULL FK users, scheduled_for timestamptz NULL, published_at timestamptz NULL, first_published_at timestamptz NULL, author_id uuid NOT NULL FK users, version int DEFAULT 0, created_at/updated_at) ; CHECK `(status='SCHEDULED') = (scheduled_for IS NOT NULL)` et `(status IN ('PUBLISHED','PUBLISHED_MODIFIED')) = (published_at IS NOT NULL)` et `(status='PUBLISHED_MODIFIED') = (draft IS NOT NULL)` ; index `(status, display_date DESC, published_at DESC)` et `(status, scheduled_for)` ; aucune ligne insérée
- [X] T005 [P] Entité `NewsItem` + énumération `NewsStatus` dans `api/src/main/java/mr/cjd/site/content/domain/NewsItem.java` (verrou optimiste `version`, `missingArabic()` = titre, résumé ou texte AR vide)
- [X] T006 [P] `NewsRepository` dans `api/src/main/java/mr/cjd/site/content/infra/NewsRepository.java` (publiées triées `display_date DESC, published_at DESC`, filtre AR complet, par slug, dues `status='SCHEDULED' AND scheduled_for <= now` ; lecture publique limitée à `PUBLISHED`/`PUBLISHED_MODIFIED`, version publiée)
- [X] T007 [P] `Slugs` dans `api/src/main/java/mr/cjd/site/content/domain/Slugs.java` (translittération ASCII, minuscules, tirets, ≤ 80 caractères, suffixe `-2`, `-3` en collision) + `SlugsTest` dans `api/src/test/java/mr/cjd/site/content/SlugsTest.java`
- [X] T008 [P] `NewsAuthorizations` (ADMIN, EDITOR) dans `api/src/main/java/mr/cjd/site/content/infra/NewsAuthorizations.java` + `NewsAuthorizationsTests`
- [X] T009 Déclarer l'usage du média de couverture (modèle `ActionMediaUsage`) dans `api/src/main/java/mr/cjd/site/content/domain/NewsMediaUsage.java`
- [X] T010 Événement `NewsChanged` et `NewsCache` (cache public invalidé) dans `api/src/main/java/mr/cjd/site/content/infra/NewsCache.java`

## Phase 3: US1 — Rédiger et publier (P1) 🎯 MVP

**Test indépendant** : créer « Les cours de vacances ont démarré », publier ; visible en tête de l'accueil et sur `/fr/actualites/<slug>`.

- [X] T011 [P] [US1] `NewsMarkdownTest` dans `api/src/test/java/mr/cjd/site/content/NewsMarkdownTest.java` : gras, italique, listes, liens `https` rendus ; `<script>`, HTML brut, titres, images, liens `http:`/`javascript:` rendus en texte
- [X] T012 [P] [US1] `NewsIntegrationTest` (Testcontainers) dans `api/src/test/java/mr/cjd/site/content/NewsIntegrationTest.java` : CRUD, publish (422 si title_fr/summary_fr/body_fr manquant), slug figé après première publication, unpublish → 404 public, `limit=3`, AR incomplet absent de `lang=ar` et `missingArabic=true`, 409 sur version obsolète, titre > 100 et résumé > 200 → 422
- [X] T013 [US1] `NewsMarkdown` (commonmark, `escapeHtml`, `sanitizeUrls`, balises autorisées `p, strong, em, ul, ol, li, a, br`, `rel="noopener nofollow"`) dans `api/src/main/java/mr/cjd/site/content/domain/NewsMarkdown.java`
- [X] T014 [US1] `NewsValidation` + `NewsService` (create, update — sur une publiée écrit dans `draft` et passe à `PUBLISHED_MODIFIED` sans changer le site —, publish (applique `draft`), discard-draft, delete DRAFT uniquement, unpublish, slug recalculé tant que `first_published_at IS NULL`) dans `api/src/main/java/mr/cjd/site/content/domain/`
- [X] T015 [US1] DTO `NewsInput`, `NewsAdmin` (selon `contracts/news-api.yaml`) dans `api/src/main/java/mr/cjd/site/content/web/dto/`
- [X] T016 [US1] `NewsAdminController` (`/api/admin/news`, `/{id}`, `/{id}/publish`, `/{id}/discard-draft`, `/{id}/unpublish`, `/preview-body`) dans `api/src/main/java/mr/cjd/site/content/web/NewsAdminController.java`
- [X] T017 [US1] `NewsApi`/`NewsDisplay` + `PublicNewsController` (`/api/public/news?lang&limit`, `/api/public/news/{slug}?lang`, Cache-Control public 30 s) dans `api/src/main/java/mr/cjd/site/content/api/` et `web/PublicNewsController.java`
- [X] T018 [P] [US1] Service et modèles admin dans `web/projects/admin/src/app/pages/news/news.service.ts`
- [X] T019 [US1] Liste des actualités (statut, AR manquant) dans `web/projects/admin/src/app/pages/news/news-list.ts` (mobile + desktop selon planches)
- [X] T020 [US1] Édition FR/AR (date, titre ≤ 100, résumé ≤ 200 avec compteur, couverture via `media-picker`, éditeur Markdown : barre Gras/Italique/Liste/Lien + aperçu rendu par l'API) dans `web/projects/admin/src/app/pages/news/news-edit.ts` ; route `news` dans la coque admin
- [X] T021 [P] [US1] Tests Vitest de l'éditeur (insertion Markdown, compteurs) dans `web/projects/admin/src/app/pages/news/news-edit.spec.ts`
- [X] T022 [US1] Section accueil (3 dernières, masquée si vide ; images en petite variante, `loading="lazy"`, accueil < 1 Mo) dans `web/projects/site/src/app/news/news-section.ts` + intégration dans la page d'accueil
- [X] T023 [US1] Page `/:lang/actualites/:slug` (SSR, `bodyHtml`, 404 bilingue) dans `web/projects/site/src/app/news/news-page.ts` + `app.routes.ts` / `app.routes.server.ts`
- [X] T024 [P] [US1] Libellés FR et AR dans `web/projects/site/src/i18n/fr.json`, `ar.json` et dictionnaires admin
- [X] T025 [US1] E2E `web/e2e/news.spec.ts` mobile ET desktop : créer, publier, voir sur l'accueil et la page ; aucune publiée → section absente ; dépubliée → 404

## Phase 4: US3 — Partage WhatsApp/Facebook (P1)

**Test indépendant** : actualité avec image ; aperçu backoffice = balises OG de la page SSR.

- [X] T026 [P] [US3] Variante `og` 1200 × 630 (JPEG recadré centré, qualité 82, rattrapage à la demande) et `MediaApi.ogImage(mediaId)` dans `api/src/main/java/mr/cjd/site/media/` + test `MediaOgVariantTests`
- [X] T027 [US3] `ogImage` absolu dans `NewsPage` et endpoint `GET /api/admin/news/{id}/share-preview?lang` (`SharePreview`) dans `NewsAdminController` + `SharePreviewTests`
- [X] T028 [US3] `SeoService.forNews(item, lang)` (`og:type=article`, `og:title`, `og:description`, `og:image` + width/height si couverture, sinon pas d'image et `twitter:card=summary`, `og:url`, `og:locale`, `hreflang`) dans `web/projects/site/src/app/seo/seo.service.ts` + `seo.service.spec.ts`
- [X] T029 [US3] Composant carte d'aperçu de partage dans `web/projects/admin/src/app/pages/news/share-preview.ts` (promu dans `web/projects/ui` seulement s'il apparaît sur deux planches, avec alors un test axe) + spec Vitest
- [X] T030 [US3] E2E SSR dans `web/e2e/news.spec.ts` : la réponse HTML de `/fr/actualites/<slug>` contient `og:title`, `og:description`, `og:image` et correspond à l'aperçu

## Phase 5: US2 — Programmer une publication (P2)

**Test indépendant** : programmer à maintenant + 2 min ; publiée sans intervention.

- [X] T031 [P] [US2] `NewsPublisherTests` (horloge fixe) dans `api/src/test/java/mr/cjd/site/content/NewsPublisherTests.java` : publie les dues, idempotent ; schedule dans le passé → 422 ; lecture publique masque `SCHEDULED` même après l'heure tant que le planificateur n'est pas passé ; publication automatique inscrite au journal au nom de celui qui a programmé
- [X] T032 [US2] `schedule` / `unschedule` dans `NewsService` (refus si `truncate(scheduledFor, minute) <= truncate(now, minute)`) et endpoints `/{id}/schedule`, `/{id}/unschedule`
- [X] T033 [US2] `NewsPublisher` `@Scheduled(cron = "0 * * * * *", zone = "Africa/Nouakchott")` dans `api/src/main/java/mr/cjd/site/content/domain/NewsPublisher.java` (publish_at = scheduled_for, `NewsChanged`)
- [X] T034 [US2] Choix « Programmé » + date/heure dans `news-edit.ts`, statut affiché dans la liste ; E2E de refus de date passée dans `web/e2e/news.spec.ts`

## Phase 6: Polish

- [X] T040 [US1] Version de travail : `NewsDraftTests` dans `api/src/test/java/mr/cjd/site/content/NewsDraftTests.java` (modifier une publiée ne change pas `/api/public/news/{slug}` ; « Publier » applique ; « Abandonner » restaure) + badge « Modifiée, non publiée » et boutons « Publier les modifications » / « Abandonner » dans `news-list.ts` et `news-edit.ts`
- [X] T041 Journal d'audit (qui, quoi, quand) pour create, update, publish, discard-draft, schedule, unschedule, unpublish, delete et publication automatique, via le journal existant, + `NewsAuditLogTests` dans `api/src/test/java/mr/cjd/site/content/NewsAuditLogTests.java`
- [X] T042 [P] `NewsAdminAccessTests` dans `api/src/test/java/mr/cjd/site/content/NewsAdminAccessTests.java` : chaque route `/api/admin/news/**` de `contracts/news-api.yaml` → 401 sans session, 403 sans rôle ADMIN/EDITOR

- [X] T035 [P] Exposer `NewsApi.missingArabic()` pour le tableau de bord (affichage réalisé par SPEC 011) et ajouter les pages d'actualités au `sitemap.xml`
- [X] T036 [P] Données de démo `scripts/seed-demo.mjs` (marquées démo, jamais en production)
- [X] T037 Vérifier RTL (propriétés logiques), a11y, aucun défilement horizontal 360–1920 px dans `web/e2e/widths.spec.ts`
- [ ] T038 *(fait : `./mvnw verify`, `npm run build`, `npm test` ; reste : Playwright et Lighthouse, non exécutables sur ce poste — port 8080 occupé par un autre projet — à vérifier en CI ou sur la pile de dev)* `./mvnw verify`, `npm run build && npm test`, Playwright mobile + desktop, Lighthouse « mobile 4G lente » et « desktop » sur l'accueil et une page d'actualité (LCP < 2,5 s, accessibilité ≥ 95, accueil < 1 Mo), scénarios de `quickstart.md` (dont SC-001 chronométré au téléphone)
- [X] T039 Revues `revue-spec`, `revue-securite`, `revue-a11y-rtl` ; corriger ; PR

## Dependencies

Setup → Foundational → US1 (MVP, inclut T040–T042 qui sont à faire avec US1 malgré leur numéro) → US3 (dépend de la page US1) et US2 (dépend du service US1), US2 et US3 parallélisables → Polish.

## Parallel examples

- Phase 2 : T005, T006, T007, T008 ensemble.
- US1 : T011 + T012 (tests) puis T018, T021, T024 pendant l'API.
- US3/US2 : T026 et T031 en parallèle.

## Implementation strategy

MVP = Phases 1–3 (publier et afficher). Puis US3 (partage, P1), puis US2 (programmation). Commit par tâche ou groupe cohérent.

## Écarts d'implémentation (2026-11-28)

- T005/T009 : entité `NewsItem` sur le modèle des actions (version publiée en colonnes + `draft`), voir data-model.md.
- T026 : la couverture reste en 3:2 ; l'image de partage est une variante `og` dérivée (research.md R5).
- T018–T020 : écrans dans `web/projects/admin/src/app/pages/news/` (`news-page.ts`, `news-editor.ts|html`, `markdown-tools.ts`).
- T022–T023 : `web/projects/site/src/app/components/news/` (section, carte réutilisée par la page) et `pages/news/news-page.ts`.
- T042 : pas de test 403 — aucune route d'actualité n'est réservée à l'administrateur, et il n'existe pas encore de rôle sans accès (trésorier : SPEC 013).
