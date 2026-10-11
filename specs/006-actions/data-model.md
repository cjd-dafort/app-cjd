# Data model — Actions

## Table `action` (migration `V006__actions.sql`)

Aucune ligne créée par la migration (principe V).

| Colonne | Type | Contrainte | Rôle |
|---|---|---|---|
| `id` | uuid | PK | identifiant |
| `photo_id` | uuid | `NULL`, FK → `media(id)` | photo publiée |
| `action_date` | date | `NULL` tant que jamais publiée | date publiée |
| `school_year` | smallint | `NULL` ou `≥ 2024` | année scolaire publiée (début : 2025 = 2025-2026) |
| `place_fr`, `place_ar` | text | `NULL` ou ≤ 80 | lieu publié |
| `title_fr`, `title_ar` | text | `NULL` ou ≤ 140 ; **`CHECK (status = 'DRAFT' OR (title_fr IS NOT NULL AND title_ar IS NOT NULL))`** | titre publié (SC-002) |
| `description_fr`, `description_ar` | text | `NULL` ou ≤ 300 | description publiée |
| `short_note_fr`, `short_note_ar` | text | `NULL` ou ≤ 80 | mention courte publiée |
| `featured` | boolean | `NOT NULL DEFAULT false` | mise en avant publiée |
| `position` | integer | `NOT NULL DEFAULT 0` | ordre dans l'année (réglage direct) |
| `draft` | jsonb | `NULL` = identique à la version publiée | version de travail |
| `draft_school_year` | smallint | `NOT NULL` | année de travail, dupliquée hors `jsonb` pour grouper la liste et calculer l'ordre sans lire le JSON |
| `status` | text | `CHECK IN ('DRAFT','PUBLISHED','PUBLISHED_MODIFIED')` | état |
| `version` | integer | `NOT NULL DEFAULT 0` | verrou optimiste |
| `created_by`, `updated_by`, `published_by` | uuid | FK → `users(id)` | auteurs |
| `created_at`, `updated_at`, `published_at` | timestamptz | | dates |

Index : `UNIQUE (school_year) WHERE featured` (une seule action mise en avant publiée par année) ;
`(status, school_year, position)` pour la lecture publique.

## Table `action_result`

| Colonne | Type | Contrainte |
|---|---|---|
| `action_id` | uuid | FK → `action(id)` `ON DELETE CASCADE` |
| `position` | smallint | `0..3` ; PK (`action_id`, `position`) |
| `admitted` | integer | `NOT NULL`, `CHECK (admitted BETWEEN 0 AND total)` |
| `total` | integer | `NOT NULL`, `CHECK (total BETWEEN 1 AND 100000)` |
| `label_fr`, `label_ar` | text | `NULL` ou ≤ 120 |

Ne porte que la version **publiée** ; les résultats de travail sont dans `draft`.

## JSON `draft`

```json
{
  "photoId": "uuid|null",
  "date": "2026-07-04",
  "schoolYear": 2025,
  "place":       { "fr": "…", "ar": "…" },
  "title":       { "fr": "…", "ar": "…" },
  "description": { "fr": "…", "ar": "…" },
  "shortNote":   { "fr": "…", "ar": "…" },
  "featured": true,
  "results": [ { "admitted": 11, "total": 34, "label": { "fr": "…", "ar": "…" } } ]
}
```

Records : `ActionContent`, `ActionResult` (`admitted`, `total` en `Integer`, `label` en `BilingualText`).

## États et transitions

```
(créer) → DRAFT ──publier──▶ PUBLISHED ──enregistrer──▶ PUBLISHED_MODIFIED ──publier──▶ PUBLISHED
             ▲                   │                            │
             └────dépublier──────┴────────dépublier───────────┘
```

- Enregistrer une saisie identique à la version publiée supprime le brouillon (`PUBLISHED`).
- Dépublier : le brouillon (ou, sans brouillon, la version publiée) devient la version de travail ; colonnes publiées
  vidées, `featured = false`, résultats publiés supprimés, `status = DRAFT`.
- Publier : colonnes ← brouillon ; si l'année change ou si l'action n'était pas publiée, `position = max + 1` de l'année ;
  si `featured`, les autres actions de l'année perdent `featured`.
- Supprimer (ADMIN) : depuis n'importe quel état.

**Version de travail effective** = `draft` s'il existe, sinon la version publiée.
**Année de groupe** (liste, ordre) = `school_year` si publiée, sinon `draft_school_year`.

## Complétude arabe

Champs comptés (FR-011) : `title`, `place`, `description`, `shortNote` : `total` = nombre de champs FR remplis, `filled` =
parmi eux, ceux dont l'AR est rempli. « Complet » si `filled = total`. `emptyArFields` liste aussi `results[i].label`.

## Entités applicatives

- `Action` (`@Entity`, `PublishableContent`) : `create`, `contentPublished()`, `workingVersion()`, `saveDraft`, `publish`,
  `unpublish`, `groupYear()`.
- `ActionContent` : `empty()`, `emptyArFields()`, `arCompleteness()`.
- `SchoolYear` : `of(LocalDate)`, `current(Clock)`, `label()`, `available(Clock)`.
- `ActionsDisplay` / `ActionCard` (`content.api`) : affichage public filtré par langue.

## Journal

| Action | Libellé (sans contenu autre que le titre FR) |
|---|---|
| `action.created` | « Action « … » : créée » |
| `action.saved` | « Action « … » : version de travail enregistrée » |
| `action.published` | « Action « … » : publiée » |
| `action.unpublished` | « Action « … » : dépubliée » |
| `action.deleted` | « Action « … » : supprimée » |
| `action.reordered` | « Actions 2025-2026 : ordre modifié » |
