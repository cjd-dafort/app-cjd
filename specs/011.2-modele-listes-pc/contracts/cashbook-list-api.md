# Contrat : liste de la caisse

Base `/api/admin/cashbook/transactions`. Session et CSRF habituels. Erreurs : `ProblemDetail` en français.

| Route | Rôles | Sans session | Rôle refusé |
|---|---|---|---|
| `GET /`, `GET /ids`, `POST /export.xlsx`, `POST /export.pdf` | ADMIN, TREASURER | 401 | 403 (EDITOR) |
| `POST /bulk-validation/preview`, `POST /bulk-validation` | ADMIN | 401 | 403 (EDITOR, TREASURER) |

## `GET /` (étendue)

Paramètres existants : `from`, `to`, `accountId`, `categoryId`, `type`, `status`, `page` (dès 0), `size` (1 à 200).
Nouveaux, facultatifs : `q`, `tab`, `sort=<colonne>,<asc|desc>`.

```json
{ "items": [], "page": 0, "size": 10, "total": 52, "incomeTotal": 0, "expenseTotal": 0, "monthIncome": 0, "monthExpense": 0,
  "tabs": { "ALL": 52, "PENDING": 2, "INCOME": 14, "EXPENSE": 34, "TRANSFER": 2 } }
```

- Sans les nouveaux paramètres, même réponse qu'avant, plus `tabs`.
- `incomeTotal` et `expenseTotal` : filtres et recherche, sans l'onglet.
- `monthIncome` et `monthExpense` : même règle, limitée au mois en cours (« Solde du mois » sans période choisie).
- `page` trop grande : la dernière page existante est renvoyée, avec son numéro.
- 400 : colonne ou sens inconnu, `q` de plus de 100 caractères.

## `GET /ids`

Mêmes filtres et même `sort` que la liste, sans page ; dans l'ordre de la liste. Réponse `{ "ids": ["…"] }`. 422 au-delà de 10 000.

## `POST /export.xlsx` et `POST /export.pdf`

```json
{ "filter": { "tab": "EXPENSE", "q": "taxi", "from": "2026-09-01" }, "sort": "DATE,desc", "ids": null }
```

- `ids` null : tout le résultat ; sinon son intersection avec `ids`. Ordre : `sort`.
- Réponse : fichier joint `caisse-AAAA-MM-JJ.xlsx` ou `.pdf`, `Cache-Control: no-store`.
- Colonnes Excel : celles du CSV actuel. PDF : date, libellé, tiers, catégorie, compte, montant, statut.
- Journal : `cash.export`, détail « Excel · 34 opérations » ; ni filtre libre ni recherche.
- 422 : aucune ligne, ou plus de 10 000 (« Filtrez la liste »).

- 503 : un PDF à la fois sur le serveur ; après 30 s d'attente, l'export est refusé.

`GET /export.csv` ne change pas (téléphone).

## `POST /bulk-validation/preview`

Corps `{ "filter": {…}, "ids": ["…"] }`. N'écrit rien.

```json
{ "items": [{ "id": "…", "version": 0 }], "total": 20500,
  "skipped": { "notPending": 3, "countGap": 0, "own": 1, "negativeBalance": 0, "changed": 0 } }
```

422 au-delà de 500 dépenses éligibles. 400 : `ids` vide, `null` ou plus de 10 000 ; `q` de plus de 100 caractères.

## `POST /bulk-validation`

Corps `{ "items": [{ "id": "…", "version": 0 }] }`, 1 à 500 lignes. Réponse `{ "validated": 2, "skipped": {…} }`.
Chaque règle est revérifiée, comptes verrouillés : deux validations simultanées ne rendent pas un solde négatif. 400 sans
`version`. 409 si une ligne change pendant l'écriture : rien n'est validé.
