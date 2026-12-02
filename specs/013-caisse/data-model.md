# Data model : Caisse (SPEC 013)

Migration unique `api/src/main/resources/db/migration/V013__cashbook.sql`. Clés UUID v7. Montants `bigint` (MRU entiers, > 0).

## Évolution de `users`

- Contrainte `users_role_check` : `role IN ('ADMIN', 'EDITOR', 'TREASURER')`.

## `cash_account` — Compte de trésorerie

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid PK | |
| `name` | text | 1–60 caractères, unique (insensible à la casse) |
| `type` | text | `CASH`, `BANKILY`, `MASRVI`, `BANK` |
| `opening_balance` | bigint | ≥ 0 ; modifiable tant qu'aucune opération ne vise le compte (FR-016) |
| `active` | boolean | désactivé : plus de saisie, reste dans l'historique et les filtres |
| `created_by`, `created_at`, `updated_by`, `updated_at` | | |
| `version` | int | verrou optimiste |

Suppression autorisée seulement sans opération (clé étrangère `ON DELETE RESTRICT` + contrôle Java).

## `cash_category` — Catégorie d'opération

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid PK | |
| `name_fr`, `name_ar` | text | 1–60 caractères |
| `direction` | text | `INCOME` ou `EXPENSE` |
| `system_code` | text null | `DUE` pour « Cotisation » (non saisissable ici, SPEC 014) |
| `active` | boolean | |
| `created_at`, `updated_by`, `updated_at` | | |

Une catégorie utilisée ne se supprime pas : seulement `active = false`. Données initiales : voir research R-11.

## `cash_receipt` — Justificatif

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid PK | |
| `storage_key` | text | `private/receipts/{aaaa}/{mm}/{uuid}.{jpg,pdf}` |
| `content_type` | text | `image/jpeg` ou `application/pdf` |
| `size` | bigint | ≤ 15 Mo |
| `uploaded_by`, `uploaded_at` | | |
| `transaction_id` | uuid null FK | rattachement ; jamais rattaché depuis > 24 h → supprimé (fichier et ligne) |
| `replaced_from` | uuid null FK `cash_transaction` | (V013_1) opération dont il a été retiré lors d'une correction : conservé, jamais purgé |

Règles (revue de sécurité) : seul `uploaded_by` peut joindre un justificatif non rattaché ; en modification, le contrôle « dépense ⇒ justificatif » utilise le type **en base**, jamais celui envoyé. Déclencheur `cash_receipt_guard` (V013_1) : `DELETE` refusé dès que `transaction_id` ou `replaced_from` est renseigné ; changement de `transaction_id` refusé si l'opération liée est `VALIDATED` ou `CANCELLED`.

## `cash_transaction` — Opération

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid PK | |
| `type` | text | `INCOME`, `EXPENSE`, `TRANSFER` |
| `transaction_date` | date | ≤ aujourd'hui (fuseau `Africa/Nouakchott`) |
| `amount` | bigint | `CHECK (amount > 0)` |
| `account_id` | uuid FK | compte (source pour un transfert) |
| `target_account_id` | uuid null FK | transfert seulement ; `CHECK (target_account_id <> account_id)` ; nul hors transfert |
| `category_id` | uuid null FK | obligatoire pour recette et dépense, nul pour un transfert ; sens cohérent avec `type` |
| `label` | text | 1–140 caractères |
| `payee` | text null | dépense : bénéficiaire (1–100) ; recette : payeur facultatif |
| `status` | text | `PENDING`, `VALIDATED`, `REJECTED`, `CANCELLED` |
| `created_by`, `created_at` | | auteur de la saisie |
| `updated_by`, `updated_at` | | dernière modification (dépense en attente ou rejetée) |
| `decided_by`, `decided_at` | null | administrateur qui a validé ou rejeté |
| `reject_reason` | text null | obligatoire si `REJECTED` |
| `cancelled_by`, `cancelled_at`, `cancel_reason` | null | annulation (motif obligatoire) |
| `reversal_of_id` | uuid null FK unique | contre-passation : désigne l'originale |
| `version` | int | verrou optimiste (R-08) |

Index : `(transaction_date desc, created_at desc)`, `(account_id)`, `(target_account_id)`, `(status)`.

### Transitions

```text
INCOME, TRANSFER : (création) → VALIDATED → CANCELLED
EXPENSE          : (création) → PENDING → VALIDATED → CANCELLED
                                 PENDING → REJECTED → PENDING (modifiée par son auteur)
Contre-passation : (création par l'annulation) → VALIDATED (jamais annulable)
```

- Valider / rejeter : rôle ADMIN, `decided_by ≠ created_by` (le refus suit la règle du double contrôle, clarification du 2026-12-02).
- Modifier : `PENDING` ou `REJECTED`, par son auteur seulement ; repasse `PENDING`.
- Annuler : rôle ADMIN, statut `VALIDATED`, pas une contre-passation, motif obligatoire.

### Déclencheur `cash_transaction_guard` (R-04)

`BEFORE UPDATE OR DELETE` : `DELETE` toujours refusé ; `UPDATE` refusé si `OLD.status IN ('VALIDATED','CANCELLED')`, sauf `VALIDATED → CANCELLED` sans changement des autres colonnes que `status`, `cancelled_*`, `cancel_reason`, `version`.

### Solde (R-03)

```text
balance(compte) = opening_balance
  + Σ signe × amount  sur les opérations au statut VALIDATED ou CANCELLED
  signe : INCOME +1 sur account ; EXPENSE −1 sur account ;
          TRANSFER −1 sur account, +1 sur target_account ;
          inversé si reversal_of_id n'est pas nul.
```

Solde total de l'écran Caisse : somme des soldes des comptes **actifs** (clarification du 2026-12-02) ; un compte désactivé garde son solde sur sa carte.

Exercice d'une opération : `FiscalYear.of(transaction_date)` (1er septembre).

## Journal d'activité

Événement `ActivityPerformed` (`content_type` = `CASH_TRANSACTION`, `CASH_ACCOUNT`, `CASH_CATEGORY`, `CASH_EXPORT`) pour : création, modification, validation, rejet, annulation, transfert, export, création ou désactivation de compte ou de catégorie. Libellé : action, type, montant, compte ; jamais le contenu du justificatif.
