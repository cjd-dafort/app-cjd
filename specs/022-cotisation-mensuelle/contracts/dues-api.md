# Contrat : API des cotisations

Base `/api/admin`. Session obligatoire (401), rôles ADMIN et TREASURER (403 pour un éditeur). **[A]** : ADMIN seul (403 aussi pour un trésorier). Erreurs en `ProblemDetail`, avec `code` et `errors[]`. Mois de 0 (septembre) à 11 (août).

## Suivi

### `GET /dues?fiscalYear=&status=&category=` (modifié)
- `scale` remplace `scaleAmount` : `{ graceDays, amounts: { STUDENT: 200, ACTIVE_MEMBER: null, … } }`.
- `missingCategory` : nombre de membres actifs sans catégorie.
- Chaque ligne : `months` devient `[{ state, due, paid, remaining }]` (`due` nul si inconnu) ; s'ajoutent `preferredLanguage` et `unallocated`. Le reste est inchangé.

### `GET /dues/export.csv` (modifié)
Une colonne par mois, catégorie, payé, reste dû à ce jour. « Non concerné » pour un mois hors adhésion. La colonne « Mensualité » donne le montant actuel.

## Barème

### `GET /dues/scales/{fiscalYear}` (modifié)
200 toujours : `{ fiscalYear, label, graceDays, amounts, version }` ; `version` nulle si le barème n'existe pas encore.

### `PUT /dues/scales/{fiscalYear}` **[A]** (modifié)
`{ graceDays, amounts, version }`. 400 : montant non entier ou ≤ 0, délai hors 0 à 30, montant déjà fixé remis à vide, aucun montant dans tout le barème. 409 : version périmée.

### `GET /dues/scales/{fiscalYear}/correction?category=&amount=` **[A]**
Aperçu : `{ members, months, keptMonths, version }` ; `keptMonths` compte les mois payés ou partiels laissés tels quels.

### `POST /dues/scales/{fiscalYear}/correction` **[A]**
`{ category, amount, reason, version }` → 200, barème à jour. 400 : motif vide ou de plus de 500 caractères. 409 : version périmée ou montant jamais fixé.

## Encaissement

### `GET /dues/{memberId}/{fiscalYear}`
Ligne de suivi d'un membre, pour la page Encaisser.

### `POST /dues/{memberId}/{fiscalYear}/payments` (remplacé)
`{ months: [2, 3], amount, expectedDue, accountId, paidOn, note }`

201 :
```json
{ "id": "…", "cashTransactionId": "…", "accountName": "Espèces", "amount": 1000,
  "months": [{ "month": 2, "amount": 500 }, { "month": 3, "amount": 500 }],
  "receiptNumber": "CJD-2026-0001", "line": { "…": "ligne de suivi à jour" } }
```

| Code HTTP | `code` | Cas |
|---|---|---|
| 400 | — | aucun mois (« Rechargez la page » si le champ manque), montant, date ou compte invalide |
| 400 | `ABOVE_DUE` | montant supérieur au dû des mois choisis |
| 409 | `DUES_CHANGED` | `expectedDue` différent du dû actuel, ou mois déjà payé ; renvoie la ligne à jour |
| 409 | `EXEMPT`, `AMOUNT_UNKNOWN`, `NOT_OWED`, `ANONYMIZED` | encaissement impossible pour ce membre ou ce mois |

`overpayment` et le code `OVERPAYMENT` disparaissent.

### `POST /dues/payments/{id}/cancel` **[A]** (inchangé)

## Reçu et messages

### `GET /dues/payments/{id}/receipt.pdf`
`application/pdf`, `Cache-Control: no-store`, nom de fichier `recu-CJD-2026-0001.pdf`. 404 si le paiement n'a pas de reçu (paiement antérieur à la SPEC 022).

### `GET /dues/payments/{id}/message` · `GET /dues/{memberId}/{fiscalYear}/reminder`
`?language=FR|AR`, langue du membre par défaut → `{ text, whatsappUrl }` ; `whatsappUrl` nul sans téléphone. La relance répond 409 `NOTHING_DUE` si rien n'est dû.

## Membre

`POST /members`, `PUT /members/{id}` : s'ajoutent `preferredLanguage` (`FR` si absent) et `exemption` (`{ reason }` ou nul ; champ absent = inchangé). 400 sans motif. Retrait : `exemption` nul, avec `exemptionMistake: true` pour « posée par erreur » (409 `EXEMPTION_OLD` si l'exemption date d'un exercice antérieur). `GET /members/{id}` : s'ajoutent ces deux champs et, par paiement, `months`, `receiptNumber`, `note`, `unallocated`.

`PUT /dues/{memberId}/{fiscalYear}/exception` : le montant doit être > 0 ; à 0, 400 avec renvoi vers l'exemption.

## Interfaces entre modules

- `cashbook.api.IncomeReceiptNumbers` : `int next(int fiscalYear)`, transaction obligatoire.
- `members.api` (`DueFigures`, `DuesTodoApi`, `MemberDirectory`) : signatures inchangées.
