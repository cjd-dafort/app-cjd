# Data Model — SPEC 013.2

Aucune table, colonne ni migration nouvelle. Existant (SPEC 013, `cash_receipt`) :

| Champ | Rôle ici |
|---|---|
| `id` | identifiant servi par `GET /receipts/{id}` |
| `content_type`, `size` | choix image/PDF, affichage du poids |
| `uploaded_at` | tri de la série (récent d'abord) |
| `transaction_id` | justificatif **actuel** de l'opération |
| `replaced_from` | opération dont le justificatif a été remplacé : versions **archivées** |

## Série d'une opération (calculée, non stockée)

`series(txId) = [receipt where transaction_id = txId] ++ [receipts where replaced_from = txId ORDER BY uploaded_at DESC]`

Règles : l'actuel est toujours premier ; un justificatif archivé reste lisible (jamais purgé, V013_1) ; une opération
sans justificatif a une série vide ; transferts et recettes sans pièce idem.

## Sortie (DTO)

`ReceiptDto` { `id`, `contentType`, `size` } inchangé ; `TransactionDetail.receipts` : `ReceiptDto[]` (nouveau),
`receipt` conservé (= `receipts[0]`) pour compatibilité des écrans non migrés.

## État de la visionneuse (client, non persisté)

`items` (série), `index`, `zoom` (0,25 à 4), `rotation` (0/90/180/270), `status` (chargement | prêt | erreur),
`operation` (résumé facultatif). Remis à zéro à chaque changement d'élément.
