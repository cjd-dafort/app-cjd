# Implementation Plan: Site public (landing page FR / AR)

**Branch**: `008-site-public` | **Date**: 2026-10-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/008-site-public/spec.md`

## Summary

Les blocs de contenu existent déjà sur le site (accroche 004, constat 005, actions 006, équipe, partenaires et publics 007) ;
cette spec **assemble la page** et ajoute ce qui manque : en-tête avec navigation et sélecteur de langue, section
« Nous soutenir » (numéros de don + publics + « Proposer un partenariat »), « Qui sommes-nous », « Contact » (coordonnées
+ WhatsApp, emplacement du formulaire SPEC 009), pied de page, référencement et partage (titre, Open Graph, `hreflang`,
JSON-LD `NGO`, `sitemap.xml`, `robots.txt`), animations d'apparition respectueuses de `prefers-reduced-motion`, cache
HTTP des pages et page « Site en maintenance ». Côté API : le bloc **« Qui sommes-nous »** (module `content`, tables
`about` et `about_mission`, migration `V008__about.sql`, publication immédiate) avec son écran d'administration, et le
module `publicsite` qui sert `sitemap.xml` et `robots.txt`. Aucune mesure d'audience, aucun cookie, aucune ressource
tierce. Décisions : [research.md](research.md).

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Angular 22 SSR (front)

**Primary Dependencies**: Spring Boot 4.1 (Web MVC, Security, Data JPA, Validation, Modulith, Flyway, Caffeine) ;
Angular 22 (`@angular/ssr`, Express), Reactive Forms typés, Tailwind CSS 4, Transloco. **Une dépendance ajoutée** (serveur de
rendu seulement, aucun octet côté navigateur) : `compression` 1.8 (licence MIT, mainteneurs d'Express, déjà présente en
dépendance transitive) + `@types/compression` ; justification : R-17.

**Storage**: PostgreSQL 18 — tables `about`, `about_mission` ; migration `V008__about.sql`

**Testing**: JUnit 5, AssertJ, Testcontainers, Spring Modulith verify ; Vitest ; Playwright mobile **et** desktop,
FR et AR ; axe-core ; Lighthouse CI (mobile 4G lente et desktop)

**Target Platform**: Linux VPS, Docker Compose, Caddy devant l'API et le rendu serveur

**Project Type**: web — monorepo `api/` + `web/` (`site`, `admin`, `ui`)

**Performance Goals**: LCP < 2,5 s (mobile 4G lente et desktop) sur `/fr` et `/ar` ; accessibilité Lighthouse ≥ 95 ;
`GET /api/public/about` < 50 ms (cache), < 10 Ko ; page rendue servie avec `Cache-Control: public, max-age=60,
stale-while-revalidate=600`

**Constraints**: changement visible < 60 s ; aucun cookie ni requête tierce ; texte brut ; WCAG 2.2 AA ; propriétés CSS
logiques ; aucun texte en dur dans `site` ; aucun défilement horizontal 360-1920 px ; lisible sans JavaScript

**Scale/Scope**: 1 page × 2 langues ; ≤ 8 missions ; 1 écran d'administration (+ planche manquante) ; ≈ 7 composants de
site nouveaux, 1 route publique de plus (`/api/public/about`), 2 de référencement, 4 d'administration

## Constitution Check

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Paires FR/AR pour tout le bloc « À propos » ; masquage d'un élément sans traduction AR ; `hreflang` ; clés `nav.*`, `about.*`, `support.*`, `contact.*`, `footer.*`, `maintenance.*` dans les deux dictionnaires. |
| II. Mobile et desktop à égalité | ✅ | Planches `Main`/`Desktop`/`Mobile-AR`/`Desktop-AR` relues ; écran d'administration sans planche : composé à partir des écrans « Bureau » et « Paramètres » (R-08) ; E2E et Lighthouse dans les deux formats. |
| III. Sobre en données | ✅ | Polices et images auto-hébergées ; aucune dépendance ; compteur et apparitions en CSS + `IntersectionObserver`. |
| IV. Accessible | ✅ | Repères (`header`, `nav`, `main`, `footer`), lien d'évitement, menu clavier, annonces « Copié », `prefers-reduced-motion`, cibles ≥ 44 px. |
| V. Rien d'inventé | ✅ | Aucune donnée de la maquette en migration (13 mai 2025, FA 0100003, missions : exemples) ; repères `[À CONFIRMER]` ; la migration crée l'unique ligne `about` **vide**. |
| VI. Le bureau garde la main | ✅ | Texte « À propos » modifiable par un administrateur ; publication immédiate décidée (spec, Hypothèses) ; journal d'activité. |
| VII. Sécurité par défaut | ✅ | Écriture ADMIN au niveau URL + `@PreAuthorize` ; CSRF ; texte brut, caractères de contrôle et bidi refusés ; JSON-LD sérialisé sans interprétation HTML ; `sitemap`/`robots` sans donnée privée ; aucun traceur. |
| VIII. Simple à exploiter | ✅ | Seule nouvelle variable : l'adresse publique du site (`CJD_SITE_URL`, déjà existante) ; Caddy route 2 chemins vers l'API. |
| IX. Testé avant d'être livré | ✅ | Table scénario → test dans `quickstart.md`. |
| X. Fidèle aux maquettes | ✅ | Écarts listés (R-08). |
| Composants répétés | ✅ | Titre de section et carte déjà dans `ui` ; le motif « bouton copier » existe (`donation-number`). Aucun nouveau composant `ui` prévu avant l'implémentation ; revérifier `ui/src/public-api.ts`. |
| Identifiants anglais | ✅ | Glossaire complété avant le code (R-02). |
| Migrations | ✅ | Nouvelle `V008__about.sql` ; aucune migration modifiée (V009 reste à la SPEC 009). |

**Post-conception** : mêmes verdicts.

## Project Structure

### Documentation

```text
specs/008-site-public/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/about-api.yaml          (+ contrat sitemap/robots)
├── checklists/requirements.md
└── tasks.md
```

### Source Code

```text
api/src/main/java/mr/cjd/site/content/
├── api/     AboutApi (lecture publique par langue)
├── domain/  About, AboutMission, AboutService, AboutValidation, AboutChanged
├── infra/   AboutRepository, AboutCache, AboutAuthorizations
└── web/     AboutAdminController, PublicAboutController, dto/ (AboutAdmin, AboutInput)
api/src/main/java/mr/cjd/site/publicsite/
├── SitemapService, SitemapController, RobotsController, TransparencyPresence (port ; défaut : absent, SPEC 015)
api/src/main/resources/db/migration/V008__about.sql ; application.yml (+ cache about-public, cjd.site-url)
api/src/test/java/mr/cjd/site/content/About*Tests.java ; publicsite/Sitemap*Tests.java

web/projects/admin/src/app/pages/about/         about-page, about.service, about.models (+ specs)
web/projects/admin/src/app/app.routes.ts        + about ; layout/navigation.ts : about delivered
web/projects/site/src/app/about/                about.service, about.resolver, about.models
web/projects/site/src/app/components/           site-header, language-switch, support, about, contact, site-footer,
                                                 reveal (directive), maintenance (+ specs)
web/projects/site/src/app/seo/                  seo.service (Title/Meta/hreflang/OG), json-ld
web/projects/site/src/app/pages/home/home.ts    assemblage dans l'ordre de FR-002 ; ids d'ancre
web/projects/site/src/server.ts                 en-têtes de cache, 503 de maintenance, dernier contenu connu
web/projects/site/src/i18n/fr.json, ar.json     + clés d'interface
infra/Caddyfile                                 + /sitemap.xml, /robots.txt → API
web/e2e/site.spec.ts ; widths.spec.ts ; lighthouse (CI)
docs/glossary.md                                + termes R-02
```

**Structure Decision** : le bloc « À propos » rejoint le module `content` (comme l'accroche, le constat et les actions : il
partage la publication de textes bilingues) ; `publicsite` porte seulement le référencement transverse (spec technique §16).

## Périmètre

| Élément | Ici | Ailleurs |
|---|---|---|
| Assemblage, en-tête, navigation, langue, pied de page, référencement, partage, maintenance | Intégralement | — |
| « Nous soutenir » (dons, publics, bouton partenariat), « Contact » (coordonnées, WhatsApp) | Intégralement | — |
| « Qui sommes-nous » : données, API, écran d'administration, bloc de site | Intégralement | — |
| Formulaire de contact | Emplacement `id="contact-form"` réservé | SPEC 009 |
| Page d'actualités et ancre `actualites` | Non | SPEC 010 |
| Section « Transparence » | Règle de présence (port `TransparencyPresence`) | SPEC 015 |

## Dépendances à valider

Aucune. Les polices sont déjà auto-hébergées ? À vérifier à l'implémentation (R-07) ; sinon, ajout des sous-ensembles latin
et arabe (licence ouverte) et justification dans le message de commit.

## Complexity Tracking

Aucune violation. Le « dernier contenu connu » côté rendu serveur ajoute une petite mémoire en processus : coût accepté pour
FR-014 (R-05).
