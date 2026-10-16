# Modèle de données — SPEC 009

Migration `V009__messages.sql` (nouvelle ; aucune migration existante modifiée). Aucune ligne n'est insérée : la table
démarre vide (principe V).

## Table `message`

| Colonne | Type | Contrainte | Note |
|---|---|---|---|
| `id` | `uuid` | PK | généré par l'application |
| `name` | `varchar(80)` | `NOT NULL`, `length >= 2` | nettoyé (R-03) |
| `contact` | `varchar(254)` | `NOT NULL` | e-mail en minuscules ou `+222XXXXXXXX` |
| `contact_type` | `varchar(10)` | `NOT NULL`, `IN ('EMAIL','PHONE')` | |
| `profile` | `varchar(30)` | `NOT NULL`, `IN ('PARENT_OR_STUDENT','FUTURE_VOLUNTEER','DONOR','NGO_OR_FUNDER','COMPANY','PUBLIC_INSTITUTION')` | |
| `text` | `varchar(2000)` | `NOT NULL`, `length >= 10` | texte brut, retours à la ligne conservés |
| `language` | `varchar(2)` | `NOT NULL`, `IN ('FR','AR')` | langue du site |
| `status` | `varchar(10)` | `NOT NULL`, `IN ('NEW','READ','HANDLED')` | défaut `NEW` |
| `internal_note` | `varchar(2000)` | | visible de l'équipe seulement |
| `note_updated_by` | `uuid` | FK `app_user(id)` `ON DELETE SET NULL` | |
| `note_updated_at` | `timestamptz` | | |
| `received_at` | `timestamptz` | `NOT NULL` | horloge de l'application |
| `read_at` | `timestamptz` | | première ouverture |
| `handled_by` | `uuid` | FK `app_user(id)` `ON DELETE SET NULL` | |
| `handled_at` | `timestamptz` | | remis à null si le traitement est annulé |
| `copy_status` | `varchar(10)` | `NOT NULL`, `IN ('PENDING','SENT','FAILED','SKIPPED')` | |
| `copy_attempts` | `smallint` | `NOT NULL`, `0..4` | 1 envoi + 3 relances |
| `copy_next_attempt_at` | `timestamptz` | | null si non `PENDING` |
| `search_text` | `varchar(2100)` | `NOT NULL` | nom + texte, minuscules sans accents (R-09) |

Contraintes de cohérence : `status = 'HANDLED'` ⇔ `handled_at IS NOT NULL` ; `copy_status = 'PENDING'` ⇔
`copy_next_attempt_at IS NOT NULL`. Index : `(received_at DESC)`, `(status, received_at DESC)`,
`(copy_status, copy_next_attempt_at) WHERE copy_status = 'PENDING'`, `(handled_at) WHERE status = 'HANDLED'`.
Aucune colonne d'IP, de `User-Agent` ni de jeton (R-05).

## Transitions de statut

```
NEW ──ouverture──▶ READ ──« Marquer comme traité »──▶ HANDLED
 │                  ▲                                   │
 └──« Traité » ─────┼───────────────────────────────────┘ (depuis NEW : passe aussi read_at)
                    └────────── « annuler » ◀───────────┘  (retour à READ, handled_* = null)
```

Ouvrir (`GET /{id}`) fait passer `NEW` → `READ` (lecture avec effet, tracée uniquement par `read_at`) ; aucun retour
vers `NEW`. Une purge supprime les `HANDLED` plus anciens que la rétention.

## Copie e-mail

`PENDING` (à envoyer, `copy_attempts` = essais faits) → `SENT` ; `PENDING` → `FAILED` quand `copy_attempts = 4` sans
succès ; `SKIPPED` quand aucune adresse de réception n'est renseignée à l'enregistrement. Délais de relance : +1 min, +5
min, +15 min après l'échec précédent.

## Compteur

`unreadMessages = count(*) where status = 'NEW'` ; exposé par `MessagesApi.unreadCount()`.
