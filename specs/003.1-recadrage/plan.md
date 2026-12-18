# Implementation Plan: Recadrer une photo (003.1)

**Branch**: `003.1-recadrage` | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)
**Input**: `specs/003.1-recadrage/spec.md` ; entrée technique `docs/specs-input/003.1-recadrage/plan-input.md` ; spec
parente `specs/003-gestion-medias/` (plan, data-model, `contracts/medias-api.yaml`)

## Summary

La SPEC 003 a livré `ui-media-crop` (cadre au ratio, glisser, flèches, zoom libre, recadrage automatique) et le
`PATCH /api/admin/media/{id}` avec `crop: {x, y, w, h}`. 003.1 **étend** ces pièces :

1. **Écran** : zoom gradué 100–300 %, deux aperçus en direct, boutons « Centrer » et « Réinitialiser », message
   « Image trop petite… », pleine page sur mobile et fenêtre sur desktop (planches `BO-*-Recadrage`).
2. **Formats** : la bannière d'accueil (`HERO`) passe en **16:9** (back, front, site public) ; une photo d'action
   (`ACTION`) gagne un **second cadrage 16:9** (« mise en avant ») avec ses propres versions publiques.
3. **Site public** : accroche affichée en 16:9 ; l'action mise en avant utilise son image 16:9.
4. **Reprise de l'existant** : migration qui remet à `NULL` les cadrages d'accueil 3:2, et rattrapage au démarrage
   qui refait les versions des photos d'accueil et crée les versions 16:9 des photos d'action.

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Angular 22 (front)
**Primary Dependencies**: existantes uniquement (Spring Boot 4.1, Spring Modulith, Flyway, TwelveMonkeys, Thumbnailator,
Angular CDK `A11yModule`, Tailwind 4). **Aucune dépendance ajoutée.**
**Storage**: PostgreSQL 18, table `media` (+ 2 colonnes) ; fichiers via `MediaStorage` (ADR-0003)
**Testing**: JUnit 5 + Testcontainers (`MediaCropTests`, nouveaux tests 16:9 et mise en avant), Vitest + axe
(`media-crop.spec.ts`, `media-picker/crop.spec.ts`, site `hero`, `actions`), Playwright mobile 390 px ET desktop 1440 px
**Target Platform**: VPS Linux, Docker Compose (inchangé)
**Project Type**: web — monorepo `api/` + `web/` (`admin`, `site`, `ui`)
**Performance Goals**: aperçus mis à jour à chaque image (CSS seulement, aucun appel réseau pendant le réglage) ;
recadrage appliqué en < 3 s pour une photo de 12 Mpx (deux jeux de versions pour une action)
**Constraints**: WCAG 2.2 AA (2.5.7 : alternative au glisser), propriétés CSS logiques, zones ≥ 44 px, poids du site
inchangé (aucun JS ajouté au site public), migrations compatibles N-1
**Scale/Scope**: quelques centaines de médias ; 1 composant `ui` refondu, 1 sélecteur modifié, 2 composants du site,
module `media` + `content` (actions)

## Constitution Check

*Gate : avant recherche — passé. Après conception — passé.*

| Principe | Vérification | Statut |
|---|---|---|
| I. Bilingue | Site public : accroche et actions en FR et AR, mêmes images ; backoffice en français comme ses autres écrans | ✅ |
| II. Mobile et desktop | `BO-Mobile-Recadrage` (pleine page) et `BO-PC-Recadrage` (fenêtre) livrés ensemble ; E2E dans les deux formats | ✅ |
| III. Sobre en données | Versions 16:9 bornées à 480/960/1600 px comme les autres ; aucun octet ajouté au site sauf pour l'action mise en avant (une image au lieu d'une) | ✅ |
| IV. Accessible | Boutons de direction, Centrer, Réinitialiser, curseur gradué avec `aria-valuetext`, flèches clavier ; axe sans violation | ✅ |
| V. Rien d'inventé | Aucun contenu ajouté ; message « Image trop petite » repris du spec-input | ✅ |
| VI. Le bureau garde la main | Le recadrage automatique reste le défaut ; l'utilisateur décide de chaque cadrage | ✅ |
| VII. Sécurité | Aucune route nouvelle ; `PATCH` existant (401 sans session, verrou optimiste, limite de traitement) ; aperçu complet toujours privé | ✅ |
| VIII. Simple à exploiter | Rattrapage automatique au démarrage, idempotent, sans commande à lancer | ✅ |
| IX. Testé | Un test par scénario d'acceptation (voir tasks) | ✅ |
| X. Fidèle aux maquettes | Planches lues dans `docs/design/sources/` (artifact illisible sans accord le 2026-12-17) : écart possible à signaler | ⚠️ |

## Décisions de conception (détail : research.md)

1. **Pas de nouvelle route** : le `PATCH /api/admin/media/{id}` reçoit un champ facultatif `featuredCrop`
   (`{x, y, w, h}` ou `null`), à côté de `crop`. Le `plan-input` évoquait `recadrages: { format, x, y, zoom }` : on garde
   le format déjà en service (`x, y, w, h`, le zoom s'en déduit) pour ne pas casser le contrat N-1 (R-01).
2. **`Slot` porte ses ratios** : `HERO` 16:9 ; `ACTION` 3:2 + ratio de mise en avant 16:9 ; `Crop.validate` prend un
   ratio au lieu d'un emplacement (R-02).
3. **Deux colonnes** `featured_crop jsonb NULL` et `featured_variants jsonb NOT NULL DEFAULT '[]'` ; les clés des
   versions 16:9 sont `{uuid}-r{rev}-f{largeur}.{ext}` ; une révision commune aux deux cadrages (R-03).
4. **Migration `V016__media_featured_crop.sql`** : ajoute les colonnes et remet à `NULL` le `crop` des médias
   `HERO` (cadrages 3:2 devenus invalides). Compatible N-1 : l'ancienne API ignore les colonnes ajoutées (R-04).
5. **Rattrapage `MediaFormatUpgrade`** (`ApplicationRunner`) : refait les versions des `HERO` dont la version JPEG n'est
   pas en 16:9 et crée les versions 16:9 des `ACTION` sans `featured_variants` ; idempotent ; une erreur sur un média
   est journalisée sans bloquer le démarrage (R-05).
6. **`MediaApi.featuredImage(id, langue)`** : image 16:9 d'une photo d'action (vide sinon) ; `ActionService` la
   renvoie dans `Card.photo` quand l'action est mise en avant ; le site n'a pas à choisir (R-06).
7. **Front** : `ui-media-crop` reçoit une liste de **formats** (`frames`) ; un seul pour la plupart des emplacements,
   deux pour une action mise en avant (onglets « Carte · 3:2 » / « Mise en avant · 16:9 »). Zoom exprimé de 100 à 300 %
   (borné par la largeur minimale de 32 px) ; aperçus en CSS (`object-position`/échelle) sans appel réseau (R-07).
8. **Image trop petite** : message si la zone fait moins de 960 px de large (version médiane servie au site) ;
   enregistrement toujours possible (R-08).

## Project Structure

### Documentation (this feature)

```text
specs/003.1-recadrage/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── media-crop-delta.md   # écart au contrat specs/003-gestion-medias/contracts/medias-api.yaml (mis à jour)
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
api/src/main/java/mr/cjd/site/media/
├── domain/Slot.java, Crop.java, Media.java, MediaModification.java, MediaService.java, MediaApiImpl.java,
│   StorageKeys.java, MediaCleanup.java, MediaFormatUpgrade.java (nouveau)
├── infra/ImageProcessing.java
├── web/MediaAdminController.java, web/dto/MediaAdmin.java
└── api/MediaApi.java
api/src/main/java/mr/cjd/site/content/domain/ActionService.java
api/src/main/resources/db/migration/V016__media_featured_crop.sql
api/src/test/java/mr/cjd/site/media/ (MediaCropTests, MediaFeaturedCropTests, MediaFormatUpgradeTests, CropTests)
web/projects/ui/src/lib/media-crop/ (media-crop.ts|html|spec.ts, crop-geometry.ts)
web/projects/ui/src/lib/media-picker/ (media-picker.ts|html, crop.spec.ts), media.models.ts
web/projects/admin/src/app/pages/actions/action-editor.html (transmet « mise en avant »)
web/projects/site/src/app/components/hero/hero.ts (16:9)
web/e2e/media-crop.spec.ts
specs/003-gestion-medias/contracts/medias-api.yaml (champ featuredCrop, ratio 16:9)
```

**Structure Decision**: monorepo existant ; extension des modules `media` et `content` et des composants `ui`
existants, aucun nouveau projet ni module.

## Complexity Tracking

Aucune violation. Un rattrapage au démarrage est préféré à une migration Java : il réutilise le traitement d'image et
`MediaStorage`, ce qu'une migration Flyway ne peut pas faire proprement.
