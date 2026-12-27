# Data model — SPEC 033

Migration `V033__board_term_years.sql`, sur `board_member` (SPEC 007) :

| Colonne | Changement | Règle |
|---|---|---|
| `term_years` | ajoutée, `text NULL` | non vide si renseignée, ≤ 20 |
| `role_fr` | devient `NULL` | non vide si renseignée, ≤ 80 |

`audience.position` (0 à 3) devient modifiable ; les quatre lignes restent fixes.
