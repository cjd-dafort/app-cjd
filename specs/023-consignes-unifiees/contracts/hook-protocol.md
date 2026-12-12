# Contrat : garde-fou d'écriture

**Déclencheur** : `PreToolUse`, matcher `Edit|Write|MultiEdit` (inchangé dans `.claude/settings.json`).

**Entrée** (stdin, JSON Claude Code) : `tool_name`, `tool_input.file_path`, et `content` | `old_string`/`new_string` | `edits[]`.

**Sorties**

| Cas | Code | Sortie |
|---|---|---|
| Conforme | 0 | rien |
| Avertissement | 0 | stdout JSON `{"hookSpecificOutput":{"hookEventName":"PreToolUse","additionalContext":"<message>"}}` |
| Refus | 2 | stderr : message ci-dessous |
| Erreur interne | 0 | stderr `garde-fichiers : erreur interne (<msg>), écriture autorisée` |

**Format d'un refus** (FR-012), une entrée par violation :

```
Refusé par .claude/hooks/garde-fichiers.mjs — règle <id> (.claude/rules/<fichier>.md)
  Motif : <extrait fautif>
  Correction : <action attendue, ex. « remplacer ml-4 par ms-4 »>
```

**Performance** : < 0,5 s (un processus Node, pas de réseau ; `git ls-files` seulement pour les migrations).
