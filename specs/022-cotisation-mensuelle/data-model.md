# Data Model: Cotisation mensuelle

Migration `V022__monthly_due_amounts.sql`. Mois numérotés de 0 (septembre) à 11 (août). Montants en MRU entiers.

## Tables nouvelles

### `due_scale_amount`
| Colonne | Type | Règle |
|---|---|---|
| `fiscal_year` | integer | FK `due_scale`, clé primaire avec `category` |
| `category` | text | `STUDENT`, `ACTIVE_MEMBER`, `BOARD`, `SUPPORTER` |
| `amount` | bigint | > 0 ; pas de ligne = montant à confirmer |

### `due_month` (mois figé)
| Colonne | Type | Règle |
|---|---|---|
| `due_id` | uuid | FK `due`, clé primaire avec `month` |
| `month` | smallint | 0 à 11 |
| `amount` | bigint | ≥ 0 ; 0 seulement si `origin = 'EXEMPT'` ; pour `EXEMPT`, la part déjà versée |
| `origin` | text | `SCALE`, `CUSTOM`, `EXEMPT` |
| `category` | text NULL | catégorie au moment du gel ; NULL pour un paiement repris d'un membre sans catégorie |

### `due_payment_month`
| Colonne | Type | Règle |
|---|---|---|
| `payment_id` | uuid | FK `due_payment`, clé primaire avec `month` |
| `month` | smallint | 0 à 11 |
| `amount` | bigint | > 0 ; somme ≤ montant du paiement |

### `due_receipt`
| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid v7 | clé primaire |
| `payment_id` | uuid | FK `due_payment`, unique |
| `fiscal_year`, `number` | integer | uniques ensemble ; exercice de la date du paiement |
| `issued_at` | timestamptz | |

### `income_receipt_counter` (module `cashbook`)
| Colonne | Type | Règle |
|---|---|---|
| `fiscal_year` | integer | clé primaire |
| `last_number` | integer | ≥ 1 |

## Colonnes ajoutées

- `member.preferred_language` text NOT NULL DEFAULT `'FR'` (`FR`, `AR`).
- `member.exempt_since` date NULL, `member.exempt_reason` text NULL (500 au plus) ; renseignés ensemble. L'anonymisation remplace le motif par « Motif effacé ».
- `due_payment.note` text NULL (500 au plus) ; effacée à l'anonymisation.

## Colonnes conservées pour l'API N-1

`due_scale.amount` (toujours écrite, d'où l'obligation d'avoir au moins un montant par barème), `due.custom_amount = 0` (lue comme exemption reprise, plus jamais écrite).

## Calcul d'un mois

| État | Condition, dans l'ordre |
|---|---|
| `NOT_OWED` (Non concerné) | avant le mois d'adhésion ou après le mois de départ |
| `EXEMPT` | figé `EXEMPT`, ou mois non soldé d'un exercice couvert par l'exemption du membre (exercice ≥ celui de `exempt_since`) |
| `PAID` | montant connu et payé ≥ montant |
| `PARTIAL` | 0 < payé < montant |
| `DUE` | impayé et échu (aujourd'hui > 1er du mois + délai) |
| `UPCOMING` | impayé et non échu, ou montant inconnu |

## Statut du membre

`EXEMPT` si l'exemption du membre couvre l'exercice consulté, ou si tous ses mois concernés sont figés `EXEMPT` ; `UNKNOWN_AMOUNT` si un mois échu n'a pas de montant, ou si aucun montant n'est connu ; `UP_TO_DATE` si rien n'est dû à ce jour ; `PARTIAL` si le premier mois échu non soldé est partiellement payé ; `LATE` sinon. Un mois partiel non échu ne rend pas le membre « Partiel ».

## Transitions

- **Changement de barème, catégorie ou mensualité** : figer les mois échus → supprimer les gels de mois non échus sans paiement actif → appliquer.
- **Exemption** : figer les mois échus à leur vrai montant → poser `exempt_since` et le motif. Les montants restent intacts sous l'exemption.
- **Retrait ordinaire** : les mois non soldés antérieurs au mois courant passent à l'origine `EXEMPT` → effacer l'exemption.
- **Retrait « posée par erreur »** (même exercice que la pose) : effacer l'exemption seulement ; les montants figés reprennent effet.
- **Correction** : changer le montant de la catégorie et les gels `SCALE` sans paiement actif.
- **Encaissement** : verrouiller → comparer `expectedDue` → figer les mois choisis → recette → paiement et parts → numéro et reçu → journal.
- **Annulation** : la recette est contre-passée ; parts et reçu restent, mais ne comptent plus.

## Parts non imputées

Le calcul affiche les parts non imputées comme si elles étaient réparties, du premier mois non soldé au dernier, dès que les montants sont connus. Elles sont écrites dans `due_payment_month` au début de toute écriture sur la cotisation du membre (barème, fiche, encaissement). Seul le surplus au-delà d'août reste `unallocated`.

## Invariants testés

1. Encaissé d'un exercice de cotisation = parts actives + parts non imputées = recettes non annulées liées (SC-003).
2. Un changement ordinaire ne modifie aucun mois échu ou payé ; une correction ne modifie aucun mois payé ou partiel (SC-005).
3. Encaissé par exercice identique avant et après `V022` (FR-014).
4. Un paiement sans parts écrit par l'API N-1 compte dès la première lecture.
5. Un encaissement = une recette, un paiement, un reçu ; ou rien.
