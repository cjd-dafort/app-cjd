# Data model — SPEC 006.2

Étend le modèle de la SPEC 006 (`specs/006-actions/data-model.md`) ; aucune colonne existante ne change.

## Table `action_revision` (migration `V006_2__action_revisions.sql`)

| Colonne | Type | Contrainte | Rôle |
|---|---|---|---|
| `id` | uuid | PK, UUID v7 | ordre de création |
| `action_id` | uuid | `NOT NULL`, FK → `action(id)` `ON DELETE CASCADE` | action |
| `kind` | text | `NOT NULL`, `CHECK IN ('CREATED','SAVED','PUBLISHED','RESTORED')` | opération |
| `content` | jsonb | `NOT NULL` | instantané `ActionContent` (format du JSON `draft` de la 006, mise en avant et résultats compris) |
| `restored_from_id` | uuid | `NULL` ; FK → `action_revision(id)` `ON DELETE SET NULL` ; renseignée pour `RESTORED` seulement | version d'origine d'une restauration |
| `created_by` | uuid | `NULL` (versions initiales sans auteur connu) ; FK → `users(id)`, sans `ON DELETE` (comptes jamais supprimés, comme pour `action`) | auteur |
| `created_at` | timestamptz | `NOT NULL` | date |

Index : `(action_id, id DESC)` (lecture paginée).
Pas de `updated_*` : une version n'est jamais modifiée.

Compatibilité N-1 : ajout de table seulement ; l'API N-1 l'ignore. Les opérations faites par l'API N-1 pendant la
bascule ne créent pas de version (fenêtre de quelques secondes, acceptée).

Reprise des actions existantes (même migration, R-07) : `PUBLISHED` depuis les colonnes publiées + `action_result`
(si `published_at IS NOT NULL`), puis `SAVED` depuis `draft` (si non nul) ; `CREATED` si ni l'un ni l'autre.

## Domaine (`mr.cjd.site.content.domain`)

- `ActionRevision` (entité) : `id`, `actionId`, `kind` (`RevisionKind`), `content` (`ActionContent`),
  `restoredFromId`, `createdBy`, `createdAt`. Fabrique `ActionRevision.of(action, kind, actor, when)`.
- `RevisionChanges` : comparaison de deux `ActionContent` → liste de `Change(field, language, kind, count)` ;
  champs : `photo`, `date`, `schoolYear`, `place`, `title`, `description`, `shortNote`, `featured`, `results` ;
  `kind` : `ADDED`, `MODIFIED`, `REMOVED` (pour `results` : `count` ajoutés / retirés / modifiés).
- `ActionService` : `create`, `save` (si changé), `publish` ajoutent une version ; nouveaux `history(id, before)` et
  `restore(id, revisionId, version, actor)`.

## États calculés d'une version (R-03)

| Rôle | Règle | Libellé | Pastille | Restaurable |
|---|---|---|---|---|
| En ligne | `PUBLISHED` la plus récente, si l'action est en ligne | « Publiée » | « En ligne » (vert) | non |
| Version de travail | la plus récente, si statut `DRAFT` ou `PUBLISHED_MODIFIED` | « Version de travail » | « Non publiée » (orange) | non |
| Ancienne | toutes les autres | « Publiée » (`PUBLISHED`) ou « Brouillon » | — (point gris) | oui |

Version **non listée** (FR-004, R-03) : `SAVED` ancienne dont la version suivante est une `PUBLISHED` de même contenu et
de même auteur qui montre déjà tous ses changements ; conservée en base, absente de `history`. Jamais la plus ancienne.

Version **initiale** : plus ancienne version d'une action dont le `kind` n'est pas `CREATED` (reprise par la
migration) ; pas de version précédente, donc pas de changements ; résumé « Version initiale (avant l'historique) ».

## Journal (`ActivityPerformed`, SPEC 011)

- `action.restored` : « Action « <titre> » : version du <date> restaurée » (nouveau).
- `action.created`, `action.saved`, `action.published`, `action.deleted` : inchangés.
