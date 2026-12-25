# Data Model

- `cash_count` : `account_id`, `theoretical_balance`, `counted_amount`, `transaction_id` (nul sans écart), `counted_by`,
  `counted_at`. Écart = compté − théorique. Lignes non modifiables.
- `cash_month_closing` : `month` (premier jour, clé), `income`, `expense`, `balance`, `pending_count`, `closed_by`,
  `closed_at`. Lignes non modifiables.
- `cash_transaction.count_gap` : vrai pour une opération « Écart de caisse ».
- `cash_category.system_code` : `COUNT_SHORTAGE` (dépense) et `COUNT_SURPLUS` (recette), jamais proposées à la saisie.
