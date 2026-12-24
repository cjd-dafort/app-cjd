# Data model (complément de la SPEC 013)

Migration `V013_4__operation_number_history.sql`.

## `cash_transaction` (colonnes ajoutées)

| Colonne | Type | Règle |
|---|---|---|
| `number_year` | int | exercice de la date à l'enregistrement ; posé par déclencheur, jamais modifié |
| `number_seq` | int | compteur de l'exercice ; unique avec `number_year` |

## `cash_operation_counter`

`fiscal_year` int PK, `last_number` int.

## `cash_transaction_change`

`id` uuid PK, `transaction_id` uuid FK, `changed_at` timestamptz, `field` text (`AMOUNT`, `DATE`, `ACCOUNT`, `CATEGORY`,
`LABEL`, `PAYEE`, `RECEIPT`), `old_value`, `new_value` text null. `UPDATE` et `DELETE` refusés par déclencheur. Le
justificatif ne porte aucune valeur (remplacement seulement).
