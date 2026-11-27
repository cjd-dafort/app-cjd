# Implementation Plan: Actualités

**Branch**: `010-actualites` | **Date**: 2026-11-28 | **Spec**: `specs/010-actualites/spec.md`
**Input**: spec + §2 de la spec technique + `docs/specs-input/010-actualites/plan-input.md`

## Summary

Un éditeur rédige des actualités bilingues (Markdown restreint), les publie tout de suite ou les programme à la minute. Le site affiche les 3 dernières sur l'accueil (section masquée s'il n'y en a aucune) et une page SSR par actualité `/:lang/actualites/:slug`, avec balises Open Graph (image 1200 × 630). Le backoffice montre un aperçu de partage WhatsApp/Facebook construit à partir des mêmes données que les balises OG.

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 (API) ; TypeScript, Angular 22 (`site` SSR, `admin`, `ui`)
**Primary Dependencies**: Spring Data JPA, Flyway, Spring Scheduling (déjà activé : `common/SchedulingConfig`), **commonmark-java** (nouvelle, voir research R2)
**Storage**: PostgreSQL, table `news` (`V010__news.sql`) ; images via le module `media` (SPEC 003) + nouvelle variante `og` 1200 × 630
**Testing**: JUnit 5 + Testcontainers (API), Vitest (front), Playwright mobile 390 px ET desktop 1440 px
**Target Platform**: site public SSR, backoffice PWA ; navigateurs récents
**Project Type**: web (monorepo `api/` + `web/`)
**Performance Goals**: publication programmée ≤ 60 s après l'heure (SC-003) ; LCP page actualité < 2,5 s
**Constraints**: aucun HTML libre ; bilingue à égalité ; RTL par propriétés logiques ; fuseau `Africa/Nouakchott`
**Scale/Scope**: quelques dizaines d'actualités par an

## Constitution Check

| Principe | Statut |
|---|---|
| Spec d'abord : rien hors spec | OK — FR-001 à FR-006 seulement |
| Mobile et desktop à égalité | OK — planches BO-Mobile/BO-PC « Actualités » lues avant de coder ; E2E dans les deux formats |
| Bilingue FR/AR, RTL logique | OK — paires `*_fr`/`*_ar`, clés Transloco, rendu `dir="rtl"` |
| Rien d'inventé | OK — aucune actualité insérée par migration ; `[À CONFIRMER]` si la maquette manque |
| Langue du code anglais (ADR-0008) | OK — `news`, `NewsItem`, `SCHEDULED` (ajouté au glossaire) |
| Sécurité (XSS) | OK — Markdown rendu côté API avec HTML échappé et liens `https` seulement |
| Modularité Spring Modulith | OK — dans `content` (tableau §16 de la spec technique), dépend de `media` via son API publique |
| Migrations immuables | OK — nouvelle migration `V010__news.sql` (+ `V010_1__media_og_variant.sql` si nécessaire) |

Re-vérification après la phase 1 : aucune violation.

## Écarts tranchés

- `plan-input.md` écrit des chemins français (`/api/public/actualites`, `…/publier`) : ADR-0008 + spec technique l'emportent → `/api/public/news`, `/api/admin/news`, `…/publish`, `…/schedule`, `…/unpublish`. Les URL publiques du site restent `/fr/actualites/<slug>` (contenu).
- L'ancien plan prévoyait un module `news` séparé : la spec technique (§16) place 010 dans `content` → paquet `mr.cjd.site.content` (classes `News*`).

## Project Structure

### Documentation

```text
specs/010-actualites/
├── plan.md  research.md  data-model.md  quickstart.md
├── contracts/news-api.yaml
└── tasks.md (régénéré par /speckit-tasks)
```

### Source Code

```text
api/src/main/java/mr/cjd/site/content/
├── api/NewsApi.java, NewsDisplay.java          # lecture publique (accueil, page, sitemap)
├── domain/NewsItem.java, NewsService.java, NewsValidation.java, NewsMarkdown.java, Slugs.java, NewsPublisher.java (@Scheduled)
├── infra/NewsRepository.java, NewsAuthorizations.java, NewsCache.java
└── web/NewsAdminController.java, PublicNewsController.java, dto/News*.java
api/src/main/java/mr/cjd/site/media/…           # variante `og` 1200 × 630 (recadrage centré)
api/src/main/resources/db/migration/V010__news.sql

web/projects/admin/src/app/pages/news/          # liste, édition, aperçu de partage
web/projects/site/src/app/pages/news/           # page d'une actualité
web/projects/site/src/app/sections/news/        # section accueil (3 dernières)
web/projects/ui/src/lib/share-preview/          # carte d'aperçu WhatsApp/Facebook (si réutilisée ailleurs, sinon dans admin)
web/projects/site/src/i18n/{fr,ar}.json        # libellés
```

**Structure Decision** : extension du module `content`, mêmes conventions que les actions (SPEC 006) : contrôleurs admin/public séparés, cache de lecture publique invalidé par événement.

## Complexity Tracking

Aucune violation à justifier. Nouvelle dépendance `org.commonmark:commonmark` (BSD-2, ~200 ko JAR côté API, aucun poids front) : justifiée en R2.
