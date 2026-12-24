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

### Conservation et effacement

Cette table garde les anciennes valeurs, **dont des noms de personnes** (`PAYEE`, parfois `LABEL`). Aucun effacement ni
correction n'est possible sans désactiver le déclencheur `cash_transaction_change_guard`. Sur demande d'effacement d'une
personne, un administrateur de la base agit en une seule transaction, après sauvegarde, et consigne l'intervention :

```sql
BEGIN;
ALTER TABLE cash_transaction_change DISABLE TRIGGER cash_transaction_change_guard;
UPDATE cash_transaction_change SET old_value = NULL, new_value = NULL WHERE id IN (/* lignes identifiées */);
ALTER TABLE cash_transaction_change ENABLE TRIGGER cash_transaction_change_guard;
-- Copie au journal d'activité (SPEC 011.1) : le libellé y figure trois fois ; search_text se recalcule seul.
UPDATE audit_log SET label = '[EFFACÉ]', detail = '[EFFACÉ]', changes = NULL
 WHERE content_type = 'CASH_TRANSACTION'
   AND content_id IN (/* identifiants des opérations ET de leurs contre-passations, qui reprennent le libellé */);
COMMIT;
```

`audit_log.content_id` est un texte : écrire les identifiants entre apostrophes. La mise à jour vide aussi les montants avant /
après de ces lignes du journal ; ils restent dans `cash_transaction_change` si l'on n'y efface que `LABEL` et `PAYEE`.

La valeur courante reste portée par `cash_transaction`, immuable elle aussi une fois l'opération validée : la procédure
ci-dessus ne l'efface pas.
