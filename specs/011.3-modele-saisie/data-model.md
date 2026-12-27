# Data model — 011.3

Aucune table ni colonne nouvelle.

## Opération de caisse : transition ajoutée

`VALIDATED → PENDING` (annulation d'une validation). Conditions, toutes requises :
- dépense ou écart de caisse, sans contre-passation (`reversal_of_id` nul) ;
- demandeur = `decided_by` ;
- `decided_at` de moins de 13 s ;
- mois non clôturé ; `version` identique.

Effets : `decided_by` et `decided_at` remis à nul, `version` + 1, journal `cash.transaction.validation_undone`.

Migration `V022_9__cash_validation_undo.sql` : remplace la fonction `cash_transaction_guard()` (compatible N-1).
`V022_10__cash_validation_undo_guard.sql` la resserre : `id` et l’écart de caisse restent figés, et la réouverture en
`PENDING` n’est admise que si `decided_at` date de moins d’une minute.
