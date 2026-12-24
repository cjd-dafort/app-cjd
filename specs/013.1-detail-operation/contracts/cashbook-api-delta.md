# Contrat : compléments à `specs/013-caisse/contracts/cashbook-api.yaml`

Aucune nouvelle route. `TransactionDetail` reçoit :

- `number: string` (« OP-2026-0142 ») ;
- `reversalLabel: string | null` (libellé de la contre-opération d'une opération annulée) ;
- `history[].changes: [{ field, from, to }]` (vide hors modification).

`PUT /transactions/{id}` : 409 « Cette dépense a plus de 7 jours : elle ne se modifie plus. » ; `canEdit` suit la même
règle.
