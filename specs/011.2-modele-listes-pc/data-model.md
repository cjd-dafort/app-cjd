# Data Model: Modèle commun des listes sur ordinateur

## Base

`V022_8__cash_transaction_search.sql`, ajout seul :

| Table | Colonne | Définition |
|---|---|---|
| `cash_transaction` | `search_text text` | `GENERATED ALWAYS AS (audit_fold(label \|\| ' ' \|\| coalesce(payee, ''))) STORED` |

Jamais écrite par l'API ni renvoyée. Aucune autre donnée nouvelle.

## API (records)

| Nom | Champs | Règles |
|---|---|---|
| `TransactionQueries.Filter` | existants + `q`, `tab`, `ids` | `q` : 100 caractères au plus ; `ids` null = tout le résultat |
| `TransactionTab` | `ALL`, `PENDING`, `INCOME`, `EXPENSE`, `TRANSFER` | s'ajoute aux filtres, ne les remplace pas |
| `TransactionSort` | `DATE`, `LABEL`, `CATEGORY`, `ACCOUNT`, `AMOUNT`, `STATUS` + sens | défaut `DATE` décroissant ; valeur inconnue : 400 |
| `TransactionPage` | existants + `tabs: Map<TransactionTab, Integer>` | `total` = nombre de l'onglet courant |
| `BulkPreview` | `items[{id, version}]`, `total`, `skipped` | 500 éligibles au plus |
| `Skipped` | `notPending`, `countGap`, `own`, `negativeBalance`, `changed` | nombres |
| `ListExport` (`common.listing`) | titre, sous-titre, colonnes, lignes | colonne : libellé, largeur, type `TEXT`, `NUMBER` ou `DATE` |

Une dépense est **éligible** si son statut est `PENDING`, si ce n'est pas un écart de caisse, si elle n'a pas été saisie par l'administrateur et si le solde
de son compte reste positif ou nul après elle et les précédentes. États inchangés : `PENDING` → `VALIDATED`.

## Front

| Type | Contenu |
|---|---|
| `ListColumn` | `key`, `label`, `sortable`, `align`, `width`, `priority` : `primary`, `secondary` ou `optional` |
| `ListTab` | `key`, `label`, `count` |
| `ListFilter` | `key`, `label`, `options`, `value` |
| `ListAction` | `key`, `label` (barre de sélection) |
| `ListQuery` | `tab`, `q`, `filters`, `sort`, `direction`, `page`, `size` |
| `PageSize` | `'auto'`, `10`, `25` ou `50` |

Effets sur l'état :

| Événement | Page | Sélection | Fiche |
|---|---|---|---|
| Onglet, filtre | 1 | vidée | fermée si la ligne quitte le résultat |
| Recherche | 1 | intersection | fermée si la ligne quitte le résultat |
| Tri, nombre de lignes | 1 | gardée | gardée |
| Page | choisie | gardée | gardée |
| « Auto » recalculé | celle de la première ligne visible | gardée | gardée |
| Action groupée réussie | gardée, ou dernière existante | vidée | rechargée |
