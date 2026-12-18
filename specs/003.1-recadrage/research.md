# Research: Recadrer une photo (003.1)

## R-01 — Forme du cadrage dans le `PATCH`

- **Decision** : garder `crop: {x, y, w, h}` (pixels de l'original redressé) et ajouter `featuredCrop` de même forme.
- **Rationale** : contrat en service depuis la SPEC 003, déjà validé (`Crop.validate`), compris par l'ancienne API
  (N-1). Le zoom affiché se déduit : `zoom = largeurMax(ratio) / w`.
- **Alternatives** : `recadrages: [{format, x, y, zoom}]` du plan-input : un tableau générique et un zoom relatif
  imposent de recalculer la zone côté API et cassent le contrat existant ; rejeté.

## R-02 — Ratios par emplacement

- **Decision** : `Slot` expose `ratio()` (`Ratio(w, h)`) et `featuredRatio()` (`Optional<Ratio>`) : `HERO` 16:9 ;
  `ACTION` 3:2 + 16:9 ; `NEWS` 3:2 ; `PORTRAIT`, logos 1:1. `Crop.validate(Ratio, largeur, hauteur)` ;
  `Crop.center(Ratio, …)`.
- **Rationale** : un seul endroit décide des formats (SPEC 003 FR-006 amendée par la clarification 2026-12-17).

## R-03 — Stockage du second cadrage

- **Decision** : colonnes `featured_crop jsonb NULL` et `featured_variants jsonb NOT NULL DEFAULT '[]'`. Une
  révision commune : tout changement de l'un ou l'autre cadrage refait **les deux** jeux de versions sous la révision
  suivante (noms `-r{n}-{l}.{ext}` et `-r{n}-f{l}.{ext}`), puis supprime les anciens après validation.
- **Rationale** : un nom de fichier ne désigne jamais deux contenus (FR-007 de la SPEC 003) ; la suppression et le
  nettoyage nocturne n'ont qu'à parcourir `variants` + `featured_variants` (`Media.allVariantKeys()`).
- **Alternatives** : versions 16:9 dans `variants` avec un champ `frame` : chaque lecture (srcset, image de partage)
  devrait filtrer, risque d'en oublier ; rejeté.

## R-04 — Migration

- **Decision** : `V016__media_featured_crop.sql` : `ALTER TABLE media ADD COLUMN featured_crop jsonb NULL`,
  `ADD COLUMN featured_variants jsonb NOT NULL DEFAULT '[]'::jsonb`, `UPDATE media SET crop = NULL WHERE slot = 'HERO'`.
- **Rationale** : ajout seulement (N-1 compatible) ; le `crop` 3:2 d'une accroche serait refusé par la nouvelle
  validation 16:9. Numéro **`V016`** (prochain numéro libre)
  et non `V003_1` : sur une base neuve, Flyway applique les versions dans l'ordre, `V003_1` passerait avant `V004_1`
  (renommage anglais des colonnes) et échouerait (`crop`, `slot` n'existent pas encore). Constaté à l'implémentation.
  `EnglishNamingMigrationTests` migre désormais jusqu'à `V015` seulement.

## R-05 — Reprise des médias existants

- **Decision** : `MediaFormatUpgrade` (`ApplicationRunner`, module `media`) : sélectionne les `HERO` non-SVG dont la
  première version JPEG n'est pas à 16:9 (±1 px) et les `ACTION` non-SVG sans `featured_variants` ; pour chacun, dans sa
  propre transaction, refait les versions depuis l'original (même chemin que le `PATCH`, auteur = `updated_by`
  existant, pas d'événement de journal). Échec : journal `WARN`, on passe au suivant.
- **Rationale** : idempotent, sans action de l'exploitant (constitution VIII) ; volumes faibles.
- **Alternatives** : migration Java Flyway (n'a pas `MediaStorage` ni le traitement d'image) ; régénération à la
  volée à la lecture publique (lente, effets de bord en GET) ; rejetées.

## R-06 — Affichage public de l'action mise en avant

- **Decision** : `MediaApi.featuredImage(UUID, Language)` → `Optional<PublicImage>` ; `ActionService` met cette image
  dans `Card.photo` si `featured`, sinon l'image 3:2. Le site ne change pas de modèle ; `ui-image` prend déjà le ratio
  des dimensions de l'image.
- **Rationale** : la décision reste côté serveur ; aucun octet de plus pour les autres cartes.

## R-07 — Composant de recadrage

- **Decision** : `ui-media-crop` garde son rôle (purement présentationnel) avec de nouvelles entrées :
  `frames: CropFrame[]` (`{ id, label, ratio, initial }`) et `layout` automatique (pleine page < 1024 px, fenêtre au-delà
  via classes `lg:`). Sortie `validate: Record<frameId, Crop | null>`. Zoom 1–3 (affiché 100–300 %), limité par
  `w ≥ 32`. Aperçus : deux boîtes au ratio, image positionnée en CSS d'après la zone (aucun appel réseau).
  « Centrer » garde le zoom ; « Réinitialiser » revient au zoom 1 centré. Le bouton « Recadrage automatique » de la
  SPEC 003 est remplacé par « Réinitialiser » (la zone centrée au zoom 1 est exactement le recadrage automatique ;
  l'enregistrer envoie `null` pour garder le comportement « suivre le centrage par défaut »).
- **Rationale** : maquettes `BO-*-Recadrage` et dialogues des planches Action ; WCAG 2.5.7.

## R-08 — Seuil « Image trop petite »

- **Decision** : message si la largeur de la zone (en pixels de l'original) est inférieure à **960 px** (version médiane servie au site, `src` de repli). Le zoom
  reste limité à `w ≥ 32` (SPEC 003). Enregistrement toujours possible.
- **Rationale** : 960 px est la version affichée par défaut sur desktop (`sizes` 560–600 px en 1,5x–2x) ; en dessous,
  l'image est agrandie par le navigateur. Hypothèse notée dans la spec (Assumptions).


## R-09 — Cadrage « mise en avant » par défaut (revue sécurité, 2026-12-18)

- **Décision** : sans `featuredCrop`, le 16:9 est le plus grand 16:9 centré **dans** la zone principale (`Crop.centerWithin`,
  même calcul côté écran `centeredWithin`). Tant que l'onglet « Mise en avant » n'est pas touché, l'écran le fait suivre
  la carte et envoie `null`.
- **Raison** : les versions `-f{w}` sont publiques et leur adresse se déduit de celle de la carte ; un 16:9 tiré de
  l'image entière rendait publique une zone que l'éditeur avait écartée (personne, mineur au bord de la photo).
- **Écarté** : clé `-f` aléatoire (n'empêche pas la fuite si l'action est mise en avant) ; ne produire les versions
  qu'à la mise en avant (le site ne pourrait plus basculer sans régénération).
