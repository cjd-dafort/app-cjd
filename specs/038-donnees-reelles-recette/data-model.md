# Data Model: Données réelles du club en recette

Migration `V040__club_data_import.sql`, compatible avec la version N-1 (ajouts avec valeur par défaut, contrainte élargie).

## Colonnes ajoutées

| Table | Colonne | Type | Règle |
|---|---|---|---|
| `cash_transaction` | `imported` | `boolean NOT NULL DEFAULT false` | vrai pour toute opération reprise ; fixe |
| `cash_transaction` | `date_pending` | `boolean NOT NULL DEFAULT false` | vrai seulement pour un versement repris |
| `cash_transaction` | `date_group_id` | `uuid NULL` | commun aux parts d'un même versement ; fixe |
| `member` | `phone_pending` | `boolean NOT NULL DEFAULT false` | vrai seulement si `phone` est nul |

- `cash_transaction_date_pending` : `CHECK (NOT date_pending OR (imported AND type = 'INCOME'))`.
- `member_phone_required` : `CHECK (phone IS NOT NULL OR anonymized_at IS NOT NULL OR phone_pending)`.
- Catégorie de recette « Adhésion » (`رسوم الانضمام`, à relire par le bureau), identifiant fixe, `ON CONFLICT DO NOTHING`.

## Table `club_data_import`

| Colonne | Type | Règle |
|---|---|---|
| `id` | `smallint PRIMARY KEY CHECK (id = 1)` | un seul chargement possible (FR-019) |
| `imported_at` | `timestamptz NOT NULL` | |
| `imported_by` | `uuid NOT NULL REFERENCES users (id)` | administrateur donné à la commande |
| `member_count`, `operation_count` | `integer NOT NULL` | aucune donnée personnelle |

## Transition de la date

```text
date_pending = true ──(date, trésorier ou administrateur)──▶ date_pending = false   (définitif)
```

Seuls `transaction_date`, `date_pending`, `updated_by`, `updated_at` et `version` changent, pour toutes les parts du
groupe ; `due_payment.paid_on` suit ; le reçu de chaque part est numéroté ; `cash_transaction_change` garde la trace
(`DATE`). Un versement annulé ne compte plus parmi les dates à confirmer.

## Justificatif joint après l'import

Admis une fois si `imported`, opération non annulée et sans justificatif. Il est joint à la part ouverte ; les autres parts
du même `date_group_id` y renvoient. Trace `RECEIPT`, sans nom de fichier. Aucune modification de `cash_transaction`.

## Correspondance des classeurs

| Classeur | Cible |
|---|---|
| Adhésions | `member` (numéro = partie numérique de l'ID, catégorie `ACTIVE_MEMBER`, langue `FR`) et une recette « Adhésion » à la date d'adhésion |
| Versements | `due`, `due_payment`, `due_payment_month`, `due_month`, recette « Cotisation » au jour du chargement, `date_pending = true`, sans reçu |
| Entrées | recette « Don » (anonyme si l'observation le dit) ou « Autre », à la date du classeur |
| Sorties | dépense validée sans justificatif, catégorie de `decisions.csv`, à la date du classeur |

Toutes les opérations portent `imported = true`. Compte unique `Masrvi` (`MASRVI`, ouverture 0). Après le chargement, `member_number_seq` repart après le plus grand numéro.
