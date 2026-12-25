# Modèle de données

Table `due_reminder` (nouvelle) :

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid | UUID v7 |
| `member_id` | uuid | `member(id)`, `ON DELETE CASCADE` |
| `fiscal_year` | integer | 2000 à 2100 |
| `language` | text | `FR` ou `AR` |
| `reminded_at` | timestamptz | |

Index `(member_id, reminded_at DESC)`. Lignes effacées à l'anonymisation.
