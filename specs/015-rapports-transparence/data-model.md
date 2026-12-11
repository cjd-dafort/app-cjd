# Data model : Rapports, subventions et transparence (SPEC 015)

Migration `api/src/main/resources/db/migration/V015__reports.sql` (nouvelle ; aucune migration commitée n'est modifiée). Clés UUID v7. Montants `bigint` (MRU entiers). Identifiants en anglais (ADR-0008, glossaire).

## Évolution de `cash_category` (module `cashbook`)

- Contrainte `system_code` élargie : `system_code IN ('DUE', 'DONATION')`.
- `UPDATE cash_category SET system_code = 'DONATION' WHERE id = '00000000-0000-7013-8000-000000000001' AND system_code IS NULL` (catégorie « Don » de `V013` ; sans effet si elle a été supprimée, la catégorie ne pouvant l'être que si elle n'a jamais servi).
- Index `cash_transaction_report ON cash_transaction (status, transaction_date) WHERE reversal_of_id IS NULL` (R-03).

## `grant_funding` — Subvention

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid PK | |
| `funder` | text | bailleur, 1–100 caractères |
| `title` | text | intitulé, 1–140 caractères |
| `granted_amount` | bigint | > 0 |
| `start_date`, `end_date` | date | `start_date ≤ end_date` |
| `agreement_reference` | text NULL | ≤ 100 caractères |
| `agreement_document_id` | uuid NULL | fichier privé (`media.api.PrivateDocuments`), PDF ≤ 15 Mo |
| `action_id` | uuid NULL | action (SPEC 006), vérifiée par `content.api.ActionDirectory` |
| `partner_id` | uuid NULL | partenaire (SPEC 007) pour le logo public |
| `status` | text | `ONGOING`, `CLOSED` |
| `created_by`, `created_at`, `updated_by`, `updated_at` | | |
| `version` | int | verrou optimiste (version exigée en modification) |

- Index : `grant_funding_status (status, start_date DESC)`.
- Transitions : `ONGOING → CLOSED` (« Clôturer ») ; `CLOSED → ONGOING` (« Rouvrir », administrateur ou trésorier). Suppression seulement si aucune ligne de `transaction_allocation` ne la vise (FR-015).
- Chiffres calculés (non stockés) : `received`, `spent`, `spentShare`, `remaining = received − spent`, `toReceive = max(granted − received, 0)`, `overrun = max(spent − granted, 0)`.

## `transaction_allocation` — Rattachement d'opération

| Colonne | Type | Règle |
|---|---|---|
| `transaction_id` | uuid PK | → `cash_transaction(id)` ; ni transfert ni contre-passation (contrôle Java via `CashFigures`) |
| `grant_id` | uuid NULL | → `grant_funding(id)` |
| `action_id` | uuid NULL | action (SPEC 006) |
| `updated_by`, `updated_at` | | |
| `version` | int | |

- `CHECK (grant_id IS NOT NULL OR action_id IS NOT NULL)` : un rattachement vidé supprime la ligne.
- Index : `transaction_allocation_grant (grant_id)`, `transaction_allocation_action (action_id)`.

## `transaction_allocation_history` — Trace des rattachements

| Colonne | Type |
|---|---|
| `id` | uuid PK |
| `transaction_id` | uuid |
| `grant_before`, `grant_after`, `action_before`, `action_after` | uuid NULL |
| `changed_by`, `changed_at` | uuid, timestamptz |

Ajout seulement ; jamais modifiée.

## `transparency_report` — Synthèse publique (une par exercice)

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid PK | |
| `fiscal_year` | int UNIQUE | année de début (`FiscalYear.start`) |
| `draft` | jsonb | réglages et textes (voir ci-dessous) |
| `published` | jsonb NULL | copie figée ; `NULL` si jamais publiée ou dépubliée |
| `status`, `version`, `updated_by`, `updated_at`, `published_by`, `published_at` | | socle `PublishableContent` (`DRAFT`, `PUBLISHED`, `PUBLISHED_MODIFIED`) |

- `CHECK ((published IS NULL) = (status = 'DRAFT'))`.
- Index partiel : `transparency_report_published (fiscal_year DESC) WHERE published IS NOT NULL` (lecture publique de la plus récente).

### `draft` (jsonb)

```text
{
  expenseGroups: [ { labelFr, labelAr, categoryIds: [uuid…] } … ],   // 1..8 groupes, catégories distinctes
  directCategoryIds: [uuid…],                                        // « directement aux élèves »
  hiddenFunders: [string…],                                          // bailleurs retirés de la liste
  texts: { fr: { intro, directShare, remaining, remainingNone }, ar: { … } }   // ≤ 400 caractères chacun
}
```

### `published` (jsonb, figé à la publication)

```text
{
  fiscalYear, label,                                   // 2025, "2025-2026"
  publishedOn,                                         // date
  income:   { total, parts: [ { labelFr, labelAr, amount, percent } ] },
  expenses: { total, parts: [ { labelFr, labelAr, amount, percent } ] },
  directShare,                                         // pourcentage entier
  remaining,                                           // résultat (recettes − dépenses)
  funders: [ { name, logoUrl? } ],
  donationCount,
  texts: { fr: {…}, ar: {…} },                         // ar absent si incomplet → section masquée en arabe
  languages: ["fr", "ar"]
}
```

- Pourcentages : arrondi à l'entier par la méthode du plus fort reste (somme = 100) ; une part < 1 % porte `percent = 0` et s'affiche « < 1 % ».
- Aucun identifiant interne, nom de membre, bénéficiaire, justificatif ni montant d'opération (FR-010, SC-003).

## Calculé, non stocké

- **Bilan d'exercice** (`cashbook.api.CashFigures.year`) : `income`, `expense`, `result`, `available` (+ date), `incomeByCategory`, `expenseByCategory` (id, nom FR, montant), `monthly[12]` (mois, recettes, dépenses), `accounts[]` (nom, solde au début, entrées, sorties, solde à la fin, actif), `pendingExpenses` (nombre), `closed` (31 août passé), `transactionCount`.
- **État des cotisations** (`members.api.DueFigures.summary`) : `counts` par `DueStatus`, `collected`, `expectedToDate`, `expected`, `remainingDue`, `memberCount`, `amountKnown`.
- **Journal d'activité** : `ActivityPerformed` pour `GRANT_CREATED`, `GRANT_UPDATED`, `GRANT_CLOSED`, `GRANT_REOPENED`, `GRANT_DELETED`, `GRANT_AGREEMENT_ATTACHED`, `ALLOCATION_CHANGED`, `REPORT_EXPORTED` (type, exercice ou subvention), `TRANSPARENCY_SAVED`, `TRANSPARENCY_PUBLISHED`, `TRANSPARENCY_UNPUBLISHED`.
