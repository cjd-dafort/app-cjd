# Data Model — SPEC 021 Cartes de membre vérifiables

Migration unique : `api/src/main/resources/db/migration/V021__membership_cards.sql` (ajouts seulement, compatible N-1).

## Ajouts à `member` (module `members`, SPEC 014)

| Colonne | Type | Règle |
|---|---|---|
| `member_number` | `integer NULL UNIQUE` | Attribué à la première carte par `nextval('member_number_seq')` ; jamais modifié ni réutilisé (FR-001). Affiché `CJD-` + 4 chiffres au moins (`CJD-0042`, `CJD-12345`). |
| `photo_key` | `text NULL` | Clé `private/member-photos/…` de `PrivateDocuments` ; nulle = initiales (FR-010). |

Séquence : `CREATE SEQUENCE member_number_seq START 1` (une séquence ne rend jamais un numéro, même après annulation : trous possibles, jamais de doublon).

## Table `membership_card` (module `cards`)

| Colonne | Type | Règle |
|---|---|---|
| `id` | `uuid PK` | UUID v7 |
| `member_id` | `uuid NOT NULL FK member(id)` | |
| `fiscal_year` | `integer NOT NULL` | Année de début de l'exercice (`FiscalYear`) |
| `verification_code` | `varchar(12) NOT NULL UNIQUE` | Crockford, sans tirets (R-03) |
| `member_number` | `integer NOT NULL` | Copie du numéro au moment de l'émission |
| `printed_name` | `varchar(120) NOT NULL` | Nom tel qu'imprimé |
| `category` | `varchar(20) NOT NULL` | `MemberCategory` au moment de l'émission |
| `issued_at` | `timestamptz NOT NULL` | |
| `issued_by` | `uuid NOT NULL` | Compte du backoffice |
| `valid_until` | `timestamptz NOT NULL` | 31 août de l'année de fin, 23:59:59 UTC (Nouakchott = UTC+0) |
| `status` | `varchar(10) NOT NULL` | `ACTIVE`, `REVOKED`, `REPLACED` (CHECK) |
| `revocation_reason` | `varchar(10) NULL` | `LOST`, `LEFT_CLUB`, `ERROR` (CHECK) ; obligatoire si `REVOKED` |
| `revoked_at` / `revoked_by` | `timestamptz NULL` / `uuid NULL` | Renseignés pour `REVOKED` et `REPLACED` |
| `replaced_by` | `uuid NULL FK membership_card(id)` | Carte qui remplace (réémission) |
| `verification_count` | `integer NOT NULL DEFAULT 0` | Vérifications publiques réussies (FR-009) |
| `last_verified_at` | `timestamptz NULL` | |
| `version` | `integer NOT NULL DEFAULT 0` | Verrou optimiste |

Index :
- `UNIQUE (member_id, fiscal_year) WHERE status = 'ACTIVE'` — une seule carte active par membre et par exercice.
- `(fiscal_year, status)` — liste filtrée.
- `CHECK (status <> 'REVOKED' OR revocation_reason IS NOT NULL)`, `CHECK (status <> 'REPLACED' OR replaced_by IS NOT NULL)`.

Aucune colonne de téléphone, d'e-mail ni de montant.

## Statuts et transitions

```text
            generate                 revoke (ADMIN, motif)
  (aucune) ─────────▶ ACTIVE ─────────────────────────────▶ REVOKED
                        │  reissue (TREASURER, ADMIN)
                        └───────────────────────────────▶ REPLACED ──▶ (nouvelle carte ACTIVE, même numéro)
  MemberBecameFormer : ACTIVE ──▶ REVOKED (LEFT_CLUB)
```

- `REVOKED` et `REPLACED` sont définitifs.
- Statut public (calculé dans cet ordre) : `REVOKED` → « Carte révoquée » ; `REPLACED` → « Carte remplacée » ; `valid_until < now` → `EXPIRED` ; sinon `VALID`. Code absent ou mal formé → `NOT_FOUND`.
- Réémission : dans une transaction, l'ancienne passe `REPLACED` (`replaced_by` = nouvelle), la nouvelle est créée `ACTIVE` pour l'exercice en cours ; contrôle d'éligibilité appliqué (FR-002) ; numéro de membre inchangé.

## Règles

| Règle | Source |
|---|---|
| Génération seulement si membre `ACTIVE` et cotisation `UP_TO_DATE` ou `EXEMPT` ; sinon 422 avec la raison | FR-002, R-05 |
| Génération refusée (409) si une carte `ACTIVE` existe pour l'exercice | Edge case |
| Révocation : `ADMIN` seulement, motif obligatoire, carte `ACTIVE` seulement (sinon 409) | FR-008 |
| Réémission : `ADMIN` ou `TREASURER`, carte `ACTIVE` de l'exercice en cours seulement (sinon 409) | FR-008 |
| Journal : `card.issued`, `card.reissued`, `card.revoked`, `card.sheet.printed` (libellé : numéro de membre, jamais le code) | FR-009 |

## Interface `MemberDirectory` (module `members`, étendue)

```text
record MemberSummary(UUID id, String name, boolean active, String category, Integer memberNumber, boolean hasPhoto)
record Eligibility(int fiscalYear, String dueStatus, boolean eligible, String reason)   // reason en français, null si éligible
Optional<MemberSummary> find(UUID id)
Eligibility eligibility(UUID id)
int assignMemberNumber(UUID id)            // idempotent
Optional<byte[]> photo(UUID id)            // JPEG
Map<UUID, String> currentDueStatuses()     // alerte de la liste
event MemberBecameFormer(UUID memberId, UUID author)
```
