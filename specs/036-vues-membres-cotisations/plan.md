# Plan — Vues PC membres, cotisations et cartes (036)

Étend les écrans `admin/pages/{members,dues,cards}`. Aucune dépendance, aucune migration.

## Front

- `shared/list/local-list-source.ts` : source en mémoire pour `ListState` (les trois API renvoient déjà toute la
  liste : environ 50 membres ; pagination serveur inutile).
- Une vue ordinateur par liste (`*-desktop.ts`) sur `ui-data-list`, sur le modèle de `cash-journal-desktop`.
- Encaissement, barème, relance : mise en page `lg:` des écrans existants, sans dupliquer la logique.

## API

Ajouts seulement si une colonne de planche manque dans les DTO actuels (à relever vue par vue).

## Tests

Vitest par vue et pour la source en mémoire ; Playwright `members`, `dues*`, `cards*` (mobile et desktop).
