# Data model — SPEC 007

Migration `V007__team.sql` (aucune ligne de contenu, sauf les 4 publics vides).

## board_member

| Colonne | Type | Règle |
|---|---|---|
| id | uuid PK | |
| name | text NOT NULL | non vide, ≤ 80 |
| role_fr | text NOT NULL | non vide, ≤ 80 |
| role_ar | text NULL | non vide si renseignée, ≤ 80 |
| portrait_id | uuid NULL → media(id) ON DELETE RESTRICT | |
| status | text NOT NULL | `ACTIVE` \| `FORMER` |
| position | integer NOT NULL | ≥ 0 ; ordre unique par table |
| version | integer NOT NULL DEFAULT 0 | verrou optimiste |
| created_by/at, updated_by/at | | auteur et date |

Index `(status, position)`. Transition : `ACTIVE ⇄ FORMER` (retour à `ACTIVE` = position max + 1).

## partner

| Colonne | Type | Règle |
|---|---|---|
| id | uuid PK | |
| name | text NOT NULL | non vide, ≤ 80 |
| logo_id | uuid NOT NULL → media(id) ON DELETE RESTRICT | |
| link | text NULL | `http(s)`, ≤ 300 |
| visible | boolean NOT NULL DEFAULT true | |
| position | integer NOT NULL | |
| version, created_*, updated_* | | |

## audience

| Colonne | Type | Règle |
|---|---|---|
| key | text PK | `PUBLIC`, `NGO`, `COMPANY`, `INSTITUTION` (CHECK) |
| position | integer NOT NULL | 0..3, fixe |
| title_fr, title_ar | text NULL | ≤ 80 |
| text_fr, text_ar | text NULL | ≤ 300 |
| version, updated_by/at | | |

Validation commune : pas de caractères de contrôle ni d'inversion bidirectionnelle ; texte brut.
