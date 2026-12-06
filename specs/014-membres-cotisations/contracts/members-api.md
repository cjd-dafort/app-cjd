# Contrat d'API — Membres et cotisations

Session obligatoire. ADMIN et TREASURER sauf mention ; Éditeur → 403 ; anonyme → 401. Erreurs : `ProblemDetail` (libellés FR). Concurrence : `version` → 409.

## Membres — `/api/admin/members`
| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/api/admin/members?status=ACTIVE` | A, T | liste complète (id, nom, téléphone, statut, statut de cotisation de l'exercice courant) |
| POST | `/api/admin/members` | A, T | création ; 409 `DUPLICATE_CONTACT` (+ `existingMemberId`) sauf `confirmedWarnings: ["DUPLICATE_CONTACT"]` |
| GET | `/api/admin/members/{id}` | A, T | fiche + historique des paiements par exercice (avec `cashTransactionId`) |
| PATCH | `/api/admin/members/{id}` | A, T | modification, passage `FORMER` / réactivation |
| DELETE | `/api/admin/members/{id}` | A, T | 409 `HAS_PAYMENTS` si paiements |
| POST | `/api/admin/members/{id}/anonymize` | ADMIN | anonymisation (demande du membre) |
| GET | `/api/admin/members/{id}/export` | A, T | données du membre en JSON (droit d'accès) ; journalisé |

## Cotisations — `/api/admin/dues`
| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/api/admin/dues/scales/{fiscalYear}` | A, T | barème (404 si non fixé) |
| PUT | `/api/admin/dues/scales/{fiscalYear}` | ADMIN | `{ amount, deadline, version? }` |
| GET | `/api/admin/dues?fiscalYear=&status=` | A, T | compteurs (`upToDate`, `partial`, `toPay`, `late`, `collected`, `expected`, `amountKnown`) + lignes (membre, dû, payé, reste, statut, téléphone pour la relance) |
| PUT | `/api/admin/dues/{memberId}/{fiscalYear}/exception` | A, T | `{ amount, reason }` ; DELETE pour revenir au barème |
| POST | `/api/admin/dues/{memberId}/{fiscalYear}/payments` | A, T | `{ amount, paidOn, accountId, overpayment? }` ; 409 `OVERPAYMENT` (+ `remaining`) si `overpayment` absent et montant > reste ; `CARRY_FORWARD` ou `KEEP` |
| POST | `/api/admin/dues/payments/{id}/cancel` | ADMIN | `{ reason }` ; contre-passation en caisse |
| GET | `/api/admin/dues/export.csv?fiscalYear=&status=` | A, T | CSV (membre, statut, dû, payé, reste) ; journalisé |

## Interfaces internes (Spring Modulith)
- `cashbook.api.DueIncomes` : `UUID record(UUID accountId, LocalDate date, int amount, String label, UUID author)` ; `void cancel(UUID transactionId, String reason, UUID author)` ; `boolean isCancelled(UUID transactionId)`.
- `members.api.MemberDirectory` (pour la SPEC 021) : `Optional<MemberSummary> find(UUID id)` → `(id, name, active)` ; aucune donnée de contact.

## Public
Aucune route. Test : aucune donnée de `member` dans `/api/public/**`.
