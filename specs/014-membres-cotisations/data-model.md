# Modèle de données — Membres et cotisations

Migration unique `V014__members_dues.sql` (crée aussi l'extension `unaccent` si absente). Montants : entiers MRU (`integer`, > 0).

## `member`
| Colonne | Type | Contrainte |
|---|---|---|
| `id` | `uuid` | PK |
| `name` | `text` | NOT NULL, 1–120 caractères |
| `phone` | `text` | NOT NULL (sauf membre anonymisé) ; 8 chiffres ou `+` suivi de 6–15 chiffres |
| `email` | `text` | NULL |
| `joined_on` | `date` | NOT NULL |
| `status` | `text` | NOT NULL, `CHECK (status IN ('ACTIVE','FORMER'))` |
| `left_at` | `date` | NULL ; renseigné au passage « Ancien » |
| `notes` | `text` | NULL, ≤ 1000 caractères |
| `anonymized_at` | `timestamptz` | NULL |
| `search_key` | `text` | NOT NULL ; `lower(unaccent(name))` |
| `created_by`, `created_at`, `updated_at` | `uuid`, `timestamptz` | NOT NULL |
| `version` | `bigint` | NOT NULL (`@Version`) |

Règles : `status = 'FORMER'` ⇔ `left_at IS NOT NULL` ; `phone` NOT NULL sauf si `anonymized_at` est renseigné (`CHECK`) ; anonymisé ⇒ `phone`, `email`, `notes` NULL, `name = 'Membre anonymisé'`. Index sur `search_key`, `phone`, `lower(email)` (non uniques : doublon = avertissement).

## `due_scale` (barème)
| Colonne | Type | Contrainte |
|---|---|---|
| `fiscal_year` | `integer` | PK (année de début), 2000–2100 |
| `amount` | `integer` | NOT NULL, > 0 |
| `deadline` | `date` | NOT NULL, dans l'exercice |
| `updated_by`, `updated_at`, `version` | | NOT NULL |

## `due` (cotisation : membre × exercice)
| Colonne | Type | Contrainte |
|---|---|---|
| `id` | `uuid` | PK |
| `member_id` | `uuid` | FK `member`, NOT NULL |
| `fiscal_year` | `integer` | NOT NULL |
| `custom_amount` | `integer` | NULL, ≥ 0 (0 = exonération) |
| `custom_reason` | `text` | NOT NULL si `custom_amount` non NULL |
| `version` | `bigint` | NOT NULL |

`UNIQUE (member_id, fiscal_year)`. Créée à la première exception ou au premier paiement ; sinon le dû vient du barème. Montant dû = `custom_amount` sinon `due_scale.amount`.

## `due_payment`
| Colonne | Type | Contrainte |
|---|---|---|
| `id` | `uuid` | PK |
| `due_id` | `uuid` | FK `due`, NOT NULL |
| `cash_transaction_id` | `uuid` | FK `cash_transaction`, NOT NULL, UNIQUE |
| `amount` | `integer` | NOT NULL, > 0 |
| `paid_on` | `date` | NOT NULL |
| `recorded_by`, `recorded_at` | | NOT NULL |

Un paiement est « annulé » quand son opération de caisse est `CANCELLED` (pas de colonne dupliquée).

## Statut calculé (par membre actif et exercice)
| Condition | Statut |
|---|---|
| aucun barème et aucune exception | `UNKNOWN_AMOUNT` (repère `[MONTANT DE LA COTISATION À CONFIRMER]`) |
| payé ≥ dû | `UP_TO_DATE` (« À jour ») |
| 0 < payé < dû | `PARTIAL` (« Partiel ») |
| payé = 0, aujourd'hui ≤ date limite | `TO_PAY` (« À payer ») |
| payé = 0, aujourd'hui > date limite | `LATE` (« En retard ») |

Payé = somme des `due_payment.amount` dont l'opération n'est pas `CANCELLED`.

## Transitions du membre
```text
ACTIVE --passer « Ancien »--> FORMER (left_at)   FORMER --réactiver--> ACTIVE
sans paiement --supprimer--> (supprimé)          avec paiements --anonymiser--> anonymisé (irréversible)
```
