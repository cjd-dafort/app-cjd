# Data Model: Recadrer une photo (003.1)

Extension de la table `media` (SPEC 003, `specs/003-gestion-medias/data-model.md`).

## Table `media` — colonnes ajoutées (`V016__media_featured_crop.sql`)

| Colonne | Type | Règle |
|---|---|---|
| `featured_crop` | `jsonb NULL` | `{x, y, w, h}` en pixels de l'original ; `NULL` = plus grand 16:9 centré dans la zone principale (`crop`, ou son centrage par défaut). Seulement pour `slot = 'ACTION'` (refusé ailleurs par l'API, champ `featuredCrop`). |
| `featured_variants` | `jsonb NOT NULL DEFAULT '[]'` | Versions publiques du cadrage 16:9 : même forme que `variants` (`width, height, format, key, weight`), formats `webp` et `jpg`, largeurs {480, 960, 1600} ≤ largeur de la zone. Vide pour tout autre emplacement et pour un SVG. |

Données reprises par la migration : `UPDATE media SET crop = NULL WHERE slot = 'HERO'` (les cadrages 3:2 d'accueil ne
respectent plus le format 16:9).

## Formats par emplacement (`Slot`)

| Emplacement | Cadrage principal | Cadrage « mise en avant » |
|---|---|---|
| `HERO` (bannière d'accueil) | **16:9** (était 3:2) | — |
| `ACTION` | 3:2 (carte) | **16:9** |
| `NEWS` | 3:2 (+ image de partage 1200 × 630) | — |
| `PORTRAIT`, `CLUB_LOGO`, `PARTNER_LOGO` | 1:1 | — |

## Règles

- Un cadrage est valide s'il est dans l'image, au ratio à ±1 px et large d'au moins 32 px (`Crop.validate`).
- **Révision commune** : tout changement de `crop` ou de `featured_crop` incrémente `revision` et refait les deux jeux
  de versions depuis l'original ; clés `{aaaa}/{mm}/{uuid}-r{rev}-{l}.{ext}` et `{aaaa}/{mm}/{uuid}-r{rev}-f{l}.{ext}`.
  Les anciennes clés sont supprimées après validation de la transaction.
- L'original (`original_key`) n'est jamais réécrit (SC-002).
- Suppression d'un média et nettoyage nocturne : `variants` ∪ `featured_variants`.

## Rattrapage au démarrage (`MediaFormatUpgrade`)

| Cas | Condition | Effet |
|---|---|---|
| Accueil ancien format | `slot = HERO`, non SVG, plus grande version `jpg` pas à 16:9 (±1 px) | versions refaites en 16:9 centré, révision +1 |
| Action sans grand format | `slot = ACTION`, non SVG, `featured_variants = []` | versions refaites (3:2 inchangé + 16:9 centré dans la zone 3:2), révision +1 |
