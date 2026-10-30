# Modèle de données — Cartes de membre vérifiables

## Entité : `MembershipCard` (table `membership_card`)

| Colonne | Type | Contrainte | Rôle |
|---|---|---|---|
| `id` | `uuid` | clé primaire | identifiant interne, jamais exposé publiquement |
| `member_id` | `uuid` | `NOT NULL`, FK → `member(id)` | membre du registre (SPEC 014) |
| `school_year` | `integer` | `NOT NULL`, `CHECK (school_year BETWEEN 2000 AND 2100)` | entier de début (`2025` = 2025-2026) |
| `card_number` | `text` | `NOT NULL`, `UNIQUE` | numéro affiché sur la carte ; format [À CONFIRMER], proposition `CJD-<année>-<séquence>` |
| `verification_token` | `text` | `NOT NULL`, `UNIQUE`, `CHECK (char_length(verification_token) = 43)` | jeton base64url dans le QR code |
| `photo_media_id` | `uuid` | `NULL`, FK → `media(id)` | photo, stockage privé |
| `status` | `text` | `NOT NULL DEFAULT 'VALID'`, `CHECK (status IN ('VALID', 'REVOKED'))` | statut stocké ; « expirée » est calculé |
| `issued_at` | `timestamptz` | `NOT NULL` | émission |
| `issued_by` | `uuid` | `NOT NULL`, FK → `users(id)` | émetteur |
| `revoked_at` | `timestamptz` | `NULL` | révocation |
| `revoked_by` | `uuid` | `NULL`, FK → `users(id)` | révocateur |
| `version` | `bigint` | `NOT NULL` | verrou optimiste (`@Version`) |

**Index** :
- `UNIQUE (member_id, school_year) WHERE status = 'VALID'` : une seule carte valide par membre et par exercice.
- `UNIQUE (verification_token)`, `UNIQUE (card_number)`.

**Contraintes de cohérence** :
- `status = 'REVOKED'` ⇒ `revoked_at IS NOT NULL` et `revoked_by IS NOT NULL`.
- `status = 'VALID'` ⇒ `revoked_at IS NULL`.

## Statut présenté (calculé, non stocké)

| Condition | Statut affiché |
|---|---|
| jeton inconnu ou mal formé | `UNKNOWN` (« Carte inconnue ») |
| `status = 'REVOKED'` | `REVOKED` (« Carte révoquée ») |
| `status = 'VALID'` et `school_year` < exercice courant | `EXPIRED` (« Carte expirée ») |
| `status = 'VALID'` et exercice courant | `VALID` (« Carte valide ») |

L'exercice courant est calculé à partir de la date du jour et de la date de début d'exercice [À CONFIRMER, SPEC 013].

## Transitions

```text
(émission) → VALID --réémission (même exercice)--> REVOKED (ancienne) + nouvelle VALID
VALID --révocation--> REVOKED   (irréversible ; on réémet)
VALID --fin d'exercice--> EXPIRED (calculé, aucune écriture)
```

## Données exposées publiquement

Seules ces données sortent de la base vers la route publique : `card_number`, le nom du membre (depuis `member`), le statut présenté, la photo (si présente). Aucun téléphone, e-mail, `member.id`, `verification_token` dans les journaux, ni `issued_by`.

## Migration

Un seul fichier Flyway `V0NN__membership_cards.sql` (NN = prochain numéro libre au moment de l'implémentation). Les migrations existantes ne sont pas modifiées (CLAUDE.md). La table est créée vide.
