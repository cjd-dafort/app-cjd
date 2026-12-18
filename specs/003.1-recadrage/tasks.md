---
description: "Tâches de la SPEC 003.1 — Recadrer une photo"
---

# Tasks: Recadrer une photo (003.1)

**Input**: `specs/003.1-recadrage/` (spec, plan, research, data-model, contracts, quickstart)
**Tests**: obligatoires (constitution IX, `qualite-revues.md`) : un test par scénario d'acceptation.

Chemins : `API = api/src/main/java/mr/cjd/site`, `API_TEST = api/src/test/java/mr/cjd/site`,
`UI = web/projects/ui/src/lib`, `ADMIN = web/projects/admin/src/app`, `SITE = web/projects/site/src/app`.

## Phase 1: Setup

- [X] T001 Relire `API/media/domain/{Slot,Crop,Media,MediaService,MediaApiImpl,MediaCleanup,StorageKeys}.java`, `API/media/infra/ImageProcessing.java`, `API/media/web/MediaAdminController.java`, `UI/media-crop/*`, `UI/media-picker/*`, `API_TEST/media/MediaCropTests.java` : noter dans `research.md` (fin de fichier, « Relecture du code ») les points d'extension confirmés
- [X] T002 [P] Ajouter au glossaire `docs/glossary.md` : « Cadrage de mise en avant → `featuredCrop`, colonne `featured_crop` » et « Bannière d'accueil (format 16:9) → `HERO` »

## Phase 2: Foundational (bloquant)

- [X] T003 Créer `api/src/main/resources/db/migration/V016__media_featured_crop.sql` : `ALTER TABLE media ADD COLUMN featured_crop jsonb NULL;` `ALTER TABLE media ADD COLUMN featured_variants jsonb NOT NULL DEFAULT '[]'::jsonb;` `UPDATE media SET crop = NULL WHERE slot = 'HERO';` (ajout seulement, compatible N-1)
- [X] T004 Créer `API/media/domain/Ratio.java` (`record Ratio(int w, int h)`, `toString()` = « 16:9 », `heightFor(int width)`) et modifier `API/media/domain/Slot.java` : `HERO` 16:9, `ACTION` 3:2 avec `featuredRatio()` = `Optional.of(16:9)`, les autres `Optional.empty()` ; `ratio()` renvoie un `Ratio` ; garder `widthRatio()/heightRatio()` délégués
- [X] T005 Modifier `API/media/domain/Crop.java` : `validate(Ratio, String field, int imageWidth, int imageHeight)` (le champ d'erreur est `crop` ou `featuredCrop`) et `center(Ratio, int, int)` ; garder les surcharges `validate(Slot, …)` / `center(Slot, …)` qui délèguent au ratio principal ; test `API_TEST/media/domain/CropTests.java` : 16:9 centré sur paysage et portrait, 16:9 refusé à ±2 px, champ d'erreur `featuredCrop`
- [X] T006 Modifier `API/media/domain/Media.java` : champs `featuredCrop` (`@JdbcTypeCode(SqlTypes.JSON)`, colonne `featured_crop`) et `featuredVariants` (`List<MediaVariant>`, colonne `featured_variants`, jamais `null`, `List.of()` par défaut) ; `crop(Crop zone, Crop featuredZone, List<MediaVariant> variants, List<MediaVariant> featuredVariants, UUID author, Instant now)` (révision +1) ; `allVariantKeys()` = clés de `variants` ∪ `featuredVariants` ; `attachFiles` reçoit aussi les versions 16:9
- [X] T007 Modifier `API/media/domain/StorageKeys.java` : `featuredVersion(id, upload, revision, width, format)` → `{aaaa}/{mm}/{uuid}-r{rev}-f{largeur}.{ext}`
- [X] T008 Modifier `API/media/infra/ImageProcessing.java` : `build(image, zone, slot)` paramétré par un ratio ; `Processed` gagne `featuredVariants` (produites pour `ACTION` à partir de `Crop.center(16:9)`, sans image de partage) ; `regenerate(original, zone, featuredZone, slot)` renvoie les deux jeux (`Regenerated(main, featured)`) en un seul décodage
- [X] T009 Remplacer dans `API/media/domain/MediaService.java`, `MediaCleanup.java` et la suppression définitive les parcours de `getVariants()` servant à supprimer/reconnaître des fichiers par `allVariantKeys()` ; l'envoi (`sendUnderPermit`, `importDemo`) écrit aussi les versions 16:9 avec `featuredVersion(…, 1, …)` et les nettoie en cas d'échec

**Checkpoint** : schéma, formats et traitement prêts ; `./mvnw -q compile` vert.

## Phase 3: User Story 1 — Cadrer l'image comme elle s'affichera (P2) 🎯 MVP

**Goal** : cadre au format de l'emplacement (accueil 16:9, actualité 3:2), zoom 100–300 %, deux aperçus, restitution,
site public de l'accueil en 16:9.
**Independent Test** : accueil › Recadrer › zoom 200 % › appliquer ; `/fr` montre l'accroche 16:9 recadrée ; réouverture fidèle.

### Tests US1

- [X] T010 [P] [US1] Étendre `API_TEST/media/MediaCropTests.java` : `uneAccrocheSeRecadreEn16Sur9` (HERO, zone 16:9 → 200, révision 2, versions 16:9 ±1 px) ; `uneAccrocheEn3Sur2EstRefusee` (422, `errors[0].field = crop`, message « format 16:9 ») ; `unRecadrageLaisseLOriginalIntact` reste vert (SHA-256) ; `uneActualiteResteEn3Sur2` — *2026-12-18 : `./mvnw verify` vert (1006 tests, 0 échec), après ajout de `featuredCrop` au test de contrat `MediaContractTests`*
- [X] T011 [P] [US1] Test `API_TEST/media/MigrationV016Tests.java` : après migration, un `HERO` avec `crop` 3:2 a `crop = NULL`, un `ACTION` garde son `crop` ; `featured_variants = '[]'` — *2026-12-18 : `./mvnw verify` vert (1006 tests, 0 échec), après ajout de `featuredCrop` au test de contrat `MediaContractTests`*
- [X] T012 [P] [US1] Réécrire `UI/media-crop/media-crop.spec.ts` : cadre 16:9 puis 3:2 puis 1:1 (zone au bon ratio ±1 px) ; libellé « Bannière d'accueil · 16:9 » ; curseur `min=100 max=300`, libellé « Zoom · 150 % » ; zoom à 200 % → zone deux fois plus étroite, centrée sur l'ancien centre ; les deux aperçus (`data-testid="preview-large"`, `"preview-small"`) changent de style à chaque zoom/déplacement ; zone initiale restituée (zoom et position) ; message « Image trop petite, elle peut paraître floue » visible si la zone fait moins de 960 px de large (photo de 800 px, ou zoom élevé), absent sinon, et « Appliquer » reste actif (FR-010) ; « Annuler » et Échap n'émettent pas `validate` ; axe sans violation
- [X] T013 [P] [US1] Mettre à jour `SITE/components/hero/hero.spec.ts` : le repère sans photo est en `aspect-16/9`

### Implémentation US1

- [X] T014 [US1] Modifier `API/media/domain/MediaService.java` `update` : validation `crop` avec `Crop.validate(slot.ratio(), "crop", …)` ; `applyCrop` refait les deux jeux via `regenerate(…)` (T008) sous la révision suivante ; anciennes clés `allVariantKeys()` supprimées après validation
- [X] T015 [US1] Modifier `API/media/web/dto/MediaAdmin.java` et `MediaAdminController.toDto` : `ratio` « 16:9 » pour HERO ; nouveaux champs `featuredRatio` (`"16:9"` ou `null`) et `featuredCrop`
- [X] T016 [US1] Mettre à jour `specs/003-gestion-medias/contracts/medias-api.yaml` (ratio `16:9`, `featuredRatio`, `featuredCrop` dans `MediaAdmin` et `MediaModification`) puis `UI/media.models.ts` (`Ratio = '3:2' | '1:1' | '16:9'`, `featuredRatio`, `featuredCrop`) ; `UI/media.contract.spec.ts` vert
- [X] T017 [US1] Modifier `UI/media-crop/crop-geometry.ts` : `Ratio` à trois valeurs (`ratioParts(ratio)`), zoom borné à `[1, 3]` et par `w ≥ 32` (`zoomMaximum`)
- [X] T018 [US1] Refondre `UI/media-crop/media-crop.ts|html` d'après `BO-Mobile-Recadrage` / `BO-PC-Recadrage` : entrées `frames: CropFrame[]` (`{ id, label, ratio, initial: Crop | null }`), `source`, `width`, `height`, `alt` ; sortie `validate: Record<string, Crop | null>` (null si la zone est exactement le centrage par défaut au zoom 1 et que l'initial était null) ; pleine page sous 1024 px (en-tête « Recadrer la photo » avec retour, barre basse « Annuler » / « Appliquer le recadrage » 52 px), fenêtre au-delà (titre « Recadrer une photo », boutons en haut, grille scène 740 px + carte de commandes) ; scène en `dir="ltr"` avec grille des tiers ; indication « {label} · glissez l'image pour la placer » ; curseur `id` unique, `min=100 max=300`, libellé « Zoom · N % » ; aperçus 120 px et 60 px au ratio, en CSS ; note « L'original est gardé : le recadrage peut être changé plus tard. » ; message « Image trop petite, elle peut paraître floue » (`role="status"`) si `zone.w < 960` (FR-010, R-08) ; jetons de couleur uniquement, propriétés logiques, zones ≥ 44 px
- [X] T019 [US1] Modifier `UI/media-picker/media-picker.ts|html` : construire `frames` depuis `media.ratio` et le libellé d'emplacement (`HERO` « Bannière d'accueil · 16:9 », `NEWS` « Image d'une actualité · 3:2 », `ACTION` « Carte · 3:2 », `PORTRAIT` « Portrait · 1:1 », `PARTNER_LOGO` « Logo · 1:1 ») ; à `validate`, envoyer `PATCH` `{version, crop}` ; mettre à jour `UI/media-picker/crop.spec.ts`
- [X] T020 [US1] Modifier `SITE/components/hero/hero.ts` : repère sans photo en `aspect-16/9` ; conteneur de la photo en `aspect-16/9` avec `object-cover` (l'image 16:9 le remplit) ; vérifier `sizes`
- [X] T021 [US1] Faire passer T010–T013 ; `cd web && npm run build && npm test` vert sur `ui` et `site`

**Checkpoint** : US1 livrable seule.

## Phase 4: User Story 2 — Recadrer sans geste de glisser (P2)

**Goal** : boutons de direction, Centrer, Réinitialiser, flèches clavier.
**Independent Test** : clavier seul : déplacer, centrer, réinitialiser, zoomer, appliquer.

- [X] T022 [P] [US2] Ajouter à `UI/media-crop/media-crop.spec.ts` : « Déplacer à gauche/vers le haut/vers le bas/à droite » déplacent d'un pas (1 % de l'image) dans le bon sens, y compris sous `dir="rtl"` sur le document ; « Centrer » garde le zoom et centre ; « Réinitialiser » revient au zoom 100 % centré ; flèches du clavier (Maj = 10 %) et touches +/− toujours actives
- [X] T023 [US2] Dans `UI/media-crop/media-crop.ts|html` : boutons à icône 48 × 44 px avec `aria-label` (« Déplacer à gauche », « Déplacer vers le haut », « Déplacer vers le bas », « Déplacer à droite »), « Centrer », « Réinitialiser » ; icônes SVG `aria-hidden` ; région `aria-live="polite"` annonçant zoom et position
- [X] T024 [US2] Faire passer T022

## Phase 5: User Story 3 — Deux cadrages pour une action (P2)

**Goal** : carte 3:2 + mise en avant 16:9, enregistrés ensemble ; site public en 16:9 pour l'action mise en avant.
**Independent Test** : action mise en avant › Recadrer › deux onglets réglés › appliquer ; `/fr` montre chaque cadrage à sa place.

### Tests US3

- [X] T025 [P] [US3] Test `API_TEST/media/MediaFeaturedCropTests.java` : `unePhotoDActionEnvoyeeADesVersions16Sur9` (POST ACTION → `featured_variants` non vide, toutes à 16:9 ±1 px, clés `-r1-f`) ; `lesDeuxCadragesSEnregistrentEnUneFois` (PATCH `{crop, featuredCrop}` → révision 2, deux jeux `-r2-`, anciens supprimés) ; `unCadrageDeMiseEnAvantHorsActionEstRefuse` (NEWS → 422 `featuredCrop`) ; `unCadrageDeMiseEnAvantEn3Sur2EstRefuse` (422) ; `featuredCropNullRetablitLeCentrage` ; `laSuppressionEffaceAussiLesVersions16Sur9` ; 401 sans session — *2026-12-18 : `./mvnw verify` vert (1006 tests, 0 échec), après ajout de `featuredCrop` au test de contrat `MediaContractTests`*
- [X] T026 [P] [US3] Test `API_TEST/media/MediaApiTests.java` : `featuredImage` renvoie l'image 16:9 d'une action, vide pour une actualité ou un média inconnu — *2026-12-18 : `./mvnw verify` vert (1006 tests, 0 échec), après ajout de `featuredCrop` au test de contrat `MediaContractTests`*
- [X] T027 [P] [US3] Test `API_TEST/content/ActionDisplayFeaturedPhotoTests.java` : la carte publique d'une action `featured` porte l'image 16:9 (FR et AR), une action ordinaire l'image 3:2 — *2026-12-18 : `./mvnw verify` vert (1006 tests, 0 échec), après ajout de `featuredCrop` au test de contrat `MediaContractTests`*
- [X] T028 [P] [US3] Ajouter à `UI/media-crop/media-crop.spec.ts` : avec deux `frames`, onglets « Carte · 3:2 » / « Mise en avant · 16:9 » (`role="tablist"`), chaque onglet garde son zoom et sa position, `validate` émet les deux cadrages ; avec un seul frame, pas d'onglets ; et à `UI/media-picker/crop.spec.ts` : pour `ACTION` avec `featured = true`, `PATCH {version, crop, featuredCrop}` ; avec `featured = false`, mention « Mettez l'action en avant pour régler aussi le grand format (16:9). » et `PATCH {version, crop}`

### Implémentation US3

- [X] T029 [US3] `API/media/web/MediaAdminController.java` : lire `featuredCrop` (présent/absent/null, même contrôle de forme que `crop`, champ d'erreur `featuredCrop`) ; `API/media/domain/MediaModification.java` : `withFeaturedCrop`, `featuredCrop` ; `MediaService.update` : refus 422 si `slot.featuredRatio()` vide ou SVG, validation 16:9, régénération si l'un des deux cadrages change ; journal `media.cropped` inchangé
- [X] T030 [US3] `API/media/api/MediaApi.java` + `MediaApiImpl.java` : `Optional<PublicImage> featuredImage(UUID, Language)` (même construction que `image`, sur `featuredVariants` ; vide si liste vide)
- [X] T031 [US3] `API/content/domain/ActionService.java` : pour la carte publique d'une action `featured`, `photo` = `featuredImage(...)` à défaut `image(...)` ; aperçu (preview) identique
- [X] T032 [US3] `UI/media-picker/media-picker.ts|html` : entrée `featured = input(false)` ; frames `[Carte · 3:2, Mise en avant · 16:9]` si `media.featuredRatio` et `featured()` ; sinon un seul frame et la mention ; `PATCH` avec `featuredCrop` seulement si l'onglet existe
- [X] T033 [US3] `ADMIN/pages/actions/action-editor.html` : passer `[featured]` (valeur du champ « Mettre en avant » du formulaire) au `ui-media-picker`
- [X] T034 [US3] Faire passer T025–T028 — *2026-12-18 : `./mvnw verify` vert (1006 tests, 0 échec), après ajout de `featuredCrop` au test de contrat `MediaContractTests`*

## Phase 6: Reprise de l'existant (transverse, US1 et US3)

- [X] T035 [P] Test `API_TEST/media/MediaFormatUpgradeTests.java` : une accroche aux versions 3:2 est refaite en 16:9 (révision +1, original intact) ; une action sans `featured_variants` en reçoit ; un second passage ne traite rien ; un média dont l'original manque est journalisé et n'empêche pas les autres — *2026-12-18 : `./mvnw verify` vert (1006 tests, 0 échec), après ajout de `featuredCrop` au test de contrat `MediaContractTests`*
- [X] T036 Créer `API/media/domain/MediaFormatUpgrade.java` (`ApplicationRunner`) : sélection décrite dans `data-model.md` (« Rattrapage au démarrage »), une transaction par média (`TransactionTemplate`), régénération via le même chemin que `applyCrop` sans événement de journal, `INFO` « Médias mis au nouveau format : N » ; ajouter à `API/media/infra/MediaRepository.java` `findBySlotIn(Collection<Slot>)`
- [X] T037 Faire passer T035 ; vérifier que les lots de démonstration (`db/demo`) passent encore (`MediaApi.importDemo` produit des versions 16:9 pour HERO et ACTION) — *2026-12-18 : `./mvnw verify` vert (1006 tests, 0 échec), après ajout de `featuredCrop` au test de contrat `MediaContractTests`*

## Phase 7: Polish & transverse

- [X] T038 [P] E2E `web/e2e/media-crop.spec.ts` (projets mobile 390 px ET desktop 1440 px) : accueil › Recadrer › zoom › appliquer › `/fr` affiche une accroche 16:9 ; parcours clavier seul ; action mise en avant (deux onglets) ; aucun défilement horizontal — *2026-12-18 : vert en mobile et desktop (6/6), avec `media.spec.ts` et `hero.spec.ts` (21 réussis, 1 ignoré) ; API relancée sur le nouveau code, V016 appliquée, reprise : 9 médias sur 9*
- [X] T039 [P] Mettre à jour `web/e2e/hero.spec.ts` et `web/e2e/actions.spec.ts` si elles vérifient le ratio 3:2 de l'accroche ou la photo de l'action mise en avant
- [X] T040 [P] Vérifier hooks et règles : `node --test '.claude/hooks/tests/*.test.mjs'` ; aucune couleur hex hors jetons, aucune propriété physique (`left`, `ml-`, `pl-`…) dans `UI/media-crop/` et `UI/media-picker/`
- [X] T041 Mettre à jour `specs/003-gestion-medias/spec.md` FR-006 (note : « accueil en 16:9 depuis la SPEC 003.1 ») et `docs/design/jetons.md` si un jeton est ajouté
- [X] T042 `cd api && ./mvnw spotless:apply && ./mvnw verify` ; `cd web && npm run build && npm test` ; dérouler `quickstart.md` — *2026-12-18 : `./mvnw verify` vert (1006 tests, 0 échec), après ajout de `featuredCrop` au test de contrat `MediaContractTests`*
- [X] T043 Revues : `revue-spec`, `revue-securite`, `revue-a11y-rtl` ; `verification-maquette` (mode A, fichiers `web/` modifiés), rapport soumis à l'utilisateur sans correction d'office — *2026-12-18 : 4 revues faites ; bloquant sécurité corrigé (R-09) ; maquette : l'utilisateur garde les planches Recadrage et a demandé fil d'Ariane + coche PC (faits)*

## Dependencies & Execution Order

- Setup (T001–T002) → Foundational (T003–T009) → US1 → US2 (même composant que US1) → US3 → Reprise → Polish.
- US3 dépend de T006–T009 (colonnes, traitement) et de la refonte du composant (T018).
- La reprise (Phase 6) dépend de T008/T014 (régénération).
- Fichiers partagés, à enchaîner sans paralléliser : `MediaService.java` (T009, T014, T029), `media-crop.ts|html`
  (T018, T023), `media-picker.ts|html` (T019, T032).

## Parallel Examples

- US1 : T010, T011, T012, T013 ensemble (fichiers de test distincts).
- US3 : T025, T026, T027, T028 ensemble.
- Polish : T038, T039, T040.

## Implementation Strategy

1. MVP = Phases 1–3 (US1) : accueil en 16:9, nouvel écran de recadrage.
2. US2 (accessibilité) complète le même composant.
3. US3 + Phase 6 : second cadrage des actions et reprise des médias existants.
4. Polish, vérifications, revues.
