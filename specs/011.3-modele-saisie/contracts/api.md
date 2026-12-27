# API — 011.3 (administrateur, CSRF ; 401 sans session, 403 éditeur et trésorier)

## POST /api/admin/cashbook/transactions/{id}/undo-validation
Corps : `{ "version": 3 }` (version rendue par la validation).
- 200 : détail de l'opération, `status: PENDING`.
- 403 : demandé par une autre personne que celle qui a validé.
- 404 : opération inconnue.
- 409 : délai dépassé, mois clôturé, version différente ou opération non validée.
- 409 aussi, pour un écart de caisse : un autre écart attend déjà une décision, ou l’argent d’un écart en recette a
  déjà été dépensé.

## POST /api/admin/cashbook/transactions/bulk-validation/undo
Corps : `{ "items": [{ "id": "…", "version": 3 }] }` (500 au plus).
- 200 : `{ "undone": 2 }`. Tout ou rien : une seule ligne refusée → 409, rien n'est changé.

## Changement de réponse
`POST …/bulk-validation` renvoie en plus `items` : les `{id, version}` validés, après validation. Ajout compatible N-1.
