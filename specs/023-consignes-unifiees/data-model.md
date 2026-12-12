# Data Model: Consignes Claude unifiées

## Fichier de règles (`.claude/rules/<theme>.md`)
- `paths` (en-tête, optionnel) : liste de globs ; absent = toujours chargé.
- Corps : `# Titre`, une phrase de portée, puis règles en puces.
- Validation : une règle n'apparaît qu'une fois dans l'ensemble (FR-008) ; mention `(hook : <id>)` si appliquée par un garde-fou (FR-009).

## Règle (puce d'un fichier de règles)
- Énoncé ; justification courte (facultative) ; nature : écrite | `(hook : id)` | `(avertissement : id)`.

## Règle de garde-fou (`.claude/hooks/regles/<id>.mjs`)
- `id` : `rtl`, `hex-color`, `i18n-keys`, `secrets`, `flyway-migration`, `ssr-globals`.
- `applies(path) → boolean`, `check({ path, texts, tool_input, root }) → { block?: Violation[], warn?: Violation[] }`.
- `ruleFile` : fichier de règles qui la décrit.

## Violation
- `rule` (id), `ruleFile`, `excerpt` (ligne ou motif fautif), `fix` (correction attendue).

## Ligne de traçabilité (`traceability.md`)
- Ancien fichier, règle (résumé), nouvel emplacement (fichier + section, ou `hook : id`, ou « supprimée, doublon de … »).
