# Modèle de données — SPEC 003

Migration : `api/src/main/resources/db/migration/V003__medias.sql` (nouvelle migration, aucune migration existante modifiée).

## Table `media`

| Colonne | Type | Null | Règle |
|---|---|---|---|
| `id` | `uuid` PK | non | UUID v7 généré par l'API |
| `nom_origine` | `text` | non | nom du fichier envoyé, assaini (pas de caractère de contrôle, 255 max) ; affichage seulement |
| `type_mime` | `text` | non | type **détecté** (`image/jpeg`, `image/png`, `image/webp`, `image/svg+xml`) du fichier reçu |
| `emplacement` | `text` | non | `ACCROCHE`, `ACTION`, `ACTUALITE`, `PORTRAIT`, `LOGO_CLUB`, `LOGO_PARTENAIRE` ; fixé à l'envoi, impose le ratio |
| `largeur` | `int` | non | largeur de l'original **redressé**, en pixels (SVG : largeur déclarée ou 0) |
| `hauteur` | `int` | non | hauteur de l'original redressé |
| `poids` | `int` | non | octets du fichier **reçu** |
| `cle_original` | `text` | oui | clé `prive/…` de l'original conservé ; nulle pour un SVG (le SVG assaini est l'unique fichier) |
| `recadrage` | `jsonb` | oui | `{x, y, l, h}` en pixels de l'original redressé ; nul = recadrage centré par défaut |
| `revision` | `int` | non | 1 à la création, +1 à chaque recadrage ; entre dans le nom des versions (R-03) |
| `variantes` | `jsonb` | non | liste `[{largeur, hauteur, format, cle, poids}]` (voir ci-dessous) |
| `alt_fr` | `text` | oui | description française ; vide → bloque la publication (FR-009) |
| `alt_ar` | `text` | oui | description arabe ; jamais bloquante |
| `inutilise_depuis` | `timestamptz` | oui | posé par le nettoyage nocturne quand plus aucun usage ; remis à nul si réutilisé (R-10) |
| `televerse_par` | `uuid` FK `utilisateur(id)` | non | auteur de l'envoi |
| `created_at` | `timestamptz` | non | date d'envoi |
| `updated_at` / `updated_by` | `timestamptz` / `uuid` FK | non | dernière modification (recadrage, descriptions) |
| `version` | `int` | non | `@Version` (verrou optimiste, 409) |

Contraintes : `CHECK (emplacement IN (…))` ; `CHECK (type_mime IN (…))` ; `CHECK (largeur >= 0 AND hauteur >= 0 AND poids > 0 AND poids <= 15728640)` ;
`CHECK (type_mime <> 'image/svg+xml' OR emplacement IN ('LOGO_CLUB','LOGO_PARTENAIRE'))` (FR-008) ;
index sur `inutilise_depuis` (balayage nocturne) ; index sur `televerse_par`.

> Écart avec la spec technique §8 (`cle_stockage`, `alt bilingue`) : la clé unique devient `cle_original` + `variantes`
> (plusieurs fichiers par média), et `alt` est éclaté en `alt_fr` / `alt_ar` (convention `TexteBilingue`, api/CLAUDE.md).

## Valeur de `variantes`

```json
[
  { "largeur": 480,  "hauteur": 320, "format": "webp", "cle": "2026/10/0199…-r1-480.webp",  "poids": 23100 },
  { "largeur": 480,  "hauteur": 320, "format": "jpg",  "cle": "2026/10/0199…-r1-480.jpg",   "poids": 41800 },
  { "largeur": 960,  "hauteur": 640, "format": "webp", "cle": "2026/10/0199…-r1-960.webp",  "poids": 71200 },
  { "largeur": 960,  "hauteur": 640, "format": "jpg",  "cle": "2026/10/0199…-r1-960.jpg",   "poids": 128400 }
]
```

Largeurs possibles : celles de {480, 960, 1600} inférieures ou égales à la largeur de la zone recadrée ; si cette
zone est plus étroite que 480 px, une seule largeur (la sienne). Pour un SVG : une seule entrée `{format: "svg", cle: "…-r1.svg"}`.
La liste ne contient jamais de clé `prive/`.

## Fichiers d'un média

| Fichier | Clé | Public ? |
|---|---|---|
| Original (redressé, sans métadonnées) | `prive/{aaaa}/{mm}/{uuid}.{jpg\|png}` (colonne `cle_original`) | non |
| Aperçu complet (photo entière, 960 px au plus, JPEG) | `prive/{aaaa}/{mm}/{uuid}-apercu.jpg` (dérivée de l'id et de `created_at`, pas de colonne) | non — servi par `GET /api/admin/medias/{id}/apercu` (session obligatoire) |
| Versions recadrées 480 / 960 / 1600 en WebP et JPEG | `{aaaa}/{mm}/{uuid}-r{révision}-{largeur}.{webp\|jpg}` (colonne `variantes`) | oui |
| SVG assaini | `{aaaa}/{mm}/{uuid}-r1.svg` (colonne `variantes`) | oui |

Supprimer un média supprime ces fichiers.

## Objets de l'API Java (module `medias.api`)

| Type | Champs | Rôle |
|---|---|---|
| `ImagePublique` | `src`, `srcsetWebp`, `srcsetJpeg`, `largeur`, `hauteur`, `alt`, `altAbsente` | Lu par les modules de contenu et exposé tel quel dans leurs DTO publics. `src` = JPEG médian de repli. SVG : `src` seul, `srcset*` vides. |
| `UsageMedia` | `type`, `contenuId`, `libelle` | Un contenu qui utilise un média (ex. `ACTION`, `42`, « Distribution de fournitures »). |
| `FournisseurUsageMedias` | `List<UsageMedia> usagesDe(UUID mediaId)` | À implémenter par chaque module de contenu. |
| `MediasApi` | `ImagePublique image(UUID, Langue)` ; `Set<UUID> sansDescriptionFr(Collection<UUID>)` | Points d'entrée des autres modules. |

Dépendances de modules (Modulith) : `medias → commun, auth` ; `contenus, equipe, parametres → medias` (déjà prévu §7.1).

## Emplacements

| Valeur | Ratio | Formats acceptés | Usage |
|---|---|---|---|
| `ACCROCHE` | 3:2 | JPEG, PNG, WebP | photo de la page d'accueil (SPEC 004) |
| `ACTION` | 3:2 | JPEG, PNG, WebP | photo d'une action (SPEC 006) |
| `ACTUALITE` | 3:2 | JPEG, PNG, WebP | couverture d'une actualité (SPEC 010, hypothèse R-08) |
| `PORTRAIT` | 1:1 | JPEG, PNG, WebP | membre du bureau (SPEC 007) |
| `LOGO_CLUB` | 1:1 | JPEG, PNG, WebP, **SVG** | logo du club (SPEC 002, à brancher) |
| `LOGO_PARTENAIRE` | 1:1 | JPEG, PNG, WebP, **SVG** | logo de partenaire (SPEC 007) |

## Règles de validation

| Règle | Où | Réponse |
|---|---|---|
| Fichier > 15 Mo | multipart | 413 « Le fichier dépasse 15 Mo » |
| Type réel hors JPEG / PNG / WebP / SVG | octets magiques | 415 « Ce fichier n'est pas une image acceptée (JPEG, PNG, WebP). » |
| HEIC reçu | octets magiques (`ftyp` heic / mif1) | 415 « Les photos HEIC doivent être converties en JPEG avant l'envoi. » |
| SVG hors `LOGO_*` | emplacement × type | 422 « Le format SVG est réservé aux logos. » |
| Image illisible | décodage | 422 « Ce fichier n'est pas une image lisible. » |
| > 40 millions de pixels | en-tête | 422 « L'image est trop grande (40 millions de pixels au maximum). » |
| SVG non assainissable | assainisseur | 422 « Ce SVG contient des éléments non autorisés. » (ou nettoyé en silence si seul du code actif est retiré, avec avertissement) |
| Recadrage hors image / ratio faux / trop petit | `PATCH` | 422 avec `erreurs[]` par champ |
| Média utilisé | `DELETE` | 409 avec la liste des usages |
| Modification concurrente | `PATCH` | 409 avec `modifiePar` et `modifieLe` |
| Emplacement `LOGO_CLUB` envoyé par un Éditeur | rôle × emplacement | 403 « Accès réservé aux administrateurs » |
| Plus de 20 envois / minute / utilisateur | Bucket4j | 429 + `Retry-After` |

## États et cycle de vie

```text
envoyé ──(rattaché à un contenu)──► utilisé ──(contenu remplacé / supprimé)──► inutilisé_depuis = date
   │                                   ▲                                             │
   └──(jamais rattaché)────────────────┼──(réutilisé avant 30 j : date remise à nul)─┘
                                       │                                             │
                                  recadrage : révision +1,                 30 jours écoulés → supprimé
                                  anciennes versions supprimées            (original + versions + ligne)
```

## Journal d'activité (`ActiviteEffectuee`)

`media.envoye`, `media.recadre`, `media.decrit`, `media.supprime`, `media.nettoye` (acteur nul = système). Le libellé
contient le nom d'origine assaini et l'emplacement, jamais un chemin disque.
