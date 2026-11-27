# Data model — SPEC 010

## Table `news` (`V010__news.sql`)

| Colonne | Type | Règle |
|---|---|---|
| id | uuid PK | |
| slug | text UNIQUE NOT NULL | R4 ; figé si `first_published_at` non nul |
| display_date | date NOT NULL | date affichée |
| title_fr / title_ar | text | ≤ 100 ; `title_fr` obligatoire |
| summary_fr / summary_ar | text | ≤ 200 ; `summary_fr` obligatoire pour publier |
| body_fr / body_ar | text | Markdown restreint ; `body_fr` obligatoire pour publier |
| cover_media_id | uuid NULL FK `media` | facultative |
| status | text CHECK IN ('DRAFT','SCHEDULED','PUBLISHED') | |
| scheduled_for | timestamptz NULL | non nul ssi `SCHEDULED` |
| published_at | timestamptz NULL | non nul ssi `PUBLISHED` |
| first_published_at | timestamptz NULL | fige le slug |
| author_id | uuid NOT NULL FK `users` | créateur |
| version | integer NOT NULL DEFAULT 0 | verrou optimiste |
| created_at / updated_at | timestamptz | |

Contraintes : `CHECK ((status='SCHEDULED') = (scheduled_for IS NOT NULL))`, `CHECK ((status='PUBLISHED') = (published_at IS NOT NULL))`, `char_length` sur titres/résumés.
Index : `(status, display_date DESC, published_at DESC)` ; `(status, scheduled_for)`.
Aucune donnée insérée (rien d'inventé).

L'usage du média de couverture est déclaré au module `media` (comme `ActionMediaUsage`) pour bloquer sa suppression.

## Transitions

```
DRAFT ──publish──▶ PUBLISHED ──unpublish──▶ DRAFT
DRAFT ──schedule(t>now)──▶ SCHEDULED ──(t atteint, NewsPublisher)──▶ PUBLISHED
SCHEDULED ──unschedule──▶ DRAFT        SCHEDULED ──publish──▶ PUBLISHED
```
Publier/programmer exige `title_fr`, `summary_fr`, `body_fr`. AR incomplet : autorisé, signalé (FR-006).
Une actualité publiée reste modifiable (les changements sont visibles tout de suite, pas de version de travail).

## Ordre public
`display_date DESC, published_at DESC` ; accueil = 3 premières ; filtre `/ar` : titre, résumé et texte AR non vides.

## Glossaire à ajouter
Programmé → `SCHEDULED` ; Programmer → `schedule` ; Slug → `slug` ; Couverture → `cover` ; Date affichée → `displayDate` ; Aperçu de partage → `sharePreview`.
