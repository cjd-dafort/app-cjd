# Modèle de données

## `grant_funding` (colonnes ajoutées par `V022_5`)

| Colonne | Type | Règle |
|---|---|---|
| `title_ar` | text NULL | non vide, 140 caractères au plus |
| `awaiting_start` | boolean NOT NULL DEFAULT false | vrai : promise, pas encore démarrée |

Lignes existantes : `title_ar` vide, statut inchangé. Aucune autre table ne change.

## Statut exposé (`GrantStatus`)

| Statut | Libellé | `status` | `awaiting_start` |
|---|---|---|---|
| `GRANTED` | Accordée | `ONGOING` | vrai |
| `ONGOING` | En cours | `ONGOING` | faux |
| `CLOSED` | Clôturée | `CLOSED` | sans effet |

Toutes les transitions sont permises, au choix du trésorier. Création sans statut : `GRANTED` ; modification sans statut : inchangé. Clôturée : aucun nouveau rattachement, ceux existants sont gardés.

## Valeurs calculées

- `receivedOverrun` = max(dépensé − reçu, 0) ; `overrun` (existant) = max(dépensé − accordé, 0).
- `receiptNumber` : voir [research.md](research.md), R-07.
- `outsidePeriod` : date de l'opération hors de `[start_date, end_date]`.

## Opération rattachable

Recette ou dépense, `VALIDATED` ou `PENDING`, ni contre-passation ni transfert, sans subvention. Une action liée n'empêche pas le rattachement et est conservée.
