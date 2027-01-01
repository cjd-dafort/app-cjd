# Data model — SPEC 010

## Table `news` (`V010__news.sql`)

Comme `action` (SPEC 006) : les colonnes portent la **version publiée**, `draft jsonb` la **version de travail** (titre, résumé, texte, couverture, date affichée), `NULL` quand elle est identique à la version publiée. Une actualité jamais publiée (brouillon, programmée) n'a que sa version de travail.

| Colonne | Type | Règle |
|---|---|---|
| id | uuid PK (v7) | |
| slug | text UNIQUE NOT NULL | `^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 90 ; suit le titre FR tant que `first_published_at IS NULL`, figé ensuite (R4) |
| cover_id | uuid NULL FK `media` | couverture publiée ; emplacement `NEWS` (3:2) + variante `og` 1200 × 630 ; obligatoire pour publier ou programmer depuis la [SPEC 010.2](../010.2-editer-actualite-pc/spec.md) (règle applicative, colonne toujours NULL possible) |
| display_date | date NULL | date affichée publiée |
| title_fr / title_ar | text NULL | ≤ 100, non vide |
| summary_fr / summary_ar | text NULL | ≤ 200, non vide |
| body_fr / body_ar | text NULL | Markdown restreint, ≤ 20 000 |
| draft | jsonb NULL | `{coverId, displayDate, title, summary, body}` |
| status | text | `DRAFT`, `SCHEDULED`, `PUBLISHED`, `PUBLISHED_MODIFIED` |
| scheduled_for / scheduled_by | timestamptz / uuid NULL | renseignés ssi `SCHEDULED` (contrainte `news_scheduled`) |
| first_published_at | timestamptz NULL | fige le slug |
| version | integer | verrou optimiste |
| created_by (auteur, FR-001), created_at, updated_by, updated_at, published_by, published_at | | `published_at` non nul ssi en ligne |

Contraintes : en ligne ⇒ `display_date`, `title_fr`, `summary_fr`, `body_fr` non nuls (`news_online_complete`) ; `PUBLISHED_MODIFIED` ⇒ `draft` non nul. Index : `(status, display_date DESC, published_at DESC)`, `(scheduled_for) WHERE status = 'SCHEDULED'`. Aucune donnée insérée.

L'usage de la couverture (publiée ou de travail) est déclaré au module `media` (`NewsMediaUsage`).

## Transitions

```
DRAFT ──publish──▶ PUBLISHED ──unpublish──▶ DRAFT
DRAFT ──schedule(t>now)──▶ SCHEDULED ──(t atteint, NewsPublisher)──▶ PUBLISHED
SCHEDULED ──unschedule──▶ DRAFT        SCHEDULED ──publish──▶ PUBLISHED
PUBLISHED ──update──▶ PUBLISHED_MODIFIED (modifs dans `draft`, site inchangé)
PUBLISHED_MODIFIED ──publish──▶ PUBLISHED (draft appliqué)   ──discard-draft──▶ PUBLISHED
PUBLISHED_MODIFIED ──unpublish──▶ DRAFT (draft appliqué aux colonnes)
```
Publier/programmer exige `title_fr`, `summary_fr`, `body_fr`. AR incomplet : autorisé, signalé (FR-006).
Une actualité publiée ne change sur le site que par « Publier » (constitution VI) : ses modifications vont dans `draft`, comme les actions (SPEC 006).

## Journal
Chaque création, modification, publication, programmation, déprogrammation, dépublication, suppression et publication automatique est inscrite au journal d'audit (qui, quoi, quand) ; la publication automatique est attribuée à l'utilisateur qui a programmé (`published_by`).

## Ordre public
`display_date DESC, published_at DESC` ; accueil = 3 premières ; filtre `/ar` : titre, résumé et texte AR non vides.

## Glossaire à ajouter
Programmé → `SCHEDULED` ; Programmer → `schedule` ; Slug → `slug` ; Couverture → `cover` ; Date affichée → `displayDate` ; Aperçu de partage → `sharePreview`.
