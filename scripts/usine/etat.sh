#!/usr/bin/env bash
# Usine logicielle (ADR-0010, lot 4) : étape de chaque spec de .specify/usine/dependances.yml.
# Sortie : une ligne « spec<TAB>étape<TAB>emplacement<TAB>worktree ». Lecture seule.
# Étapes : livree, bloquee, prete, a-specifier, attente-H1, a-planifier, attente-H2,
#          a-implementer, a-relire, attente-H4.
set -euo pipefail

ROOT=$(git rev-parse --show-toplevel)
COMMON=$(cd "$ROOT" && git rev-parse --path-format=absolute --git-common-dir)
MAIN_ROOT=$(dirname "$COMMON")
DEPS="$MAIN_ROOT/.specify/usine/dependances.yml"
REG="$COMMON/usine-emplacements"
WT_BASE="${USINE_WORKTREES:-$(dirname "$MAIN_ROOT")/cjd-worktrees}"
MARKER='^Validé[[:space:]]*:[[:space:]]*[^[:space:]]'

on_main() { git -C "$MAIN_ROOT" cat-file -e "main:specs/$1" 2>/dev/null; }
validated() { [[ -f $1 ]] && grep -qE "$MARKER" "$1"; }

stage_in() { # $1 spec, $2 worktree
  local d="$2/specs/$1"
  if [[ ! -f $d/spec.md ]]; then echo a-specifier
  elif ! validated "$d/spec.md"; then echo attente-H1
  elif [[ ! -f $d/tasks.md ]]; then echo a-planifier
  elif ! validated "$d/plan.md"; then echo attente-H2
  elif grep -qE '^\s*- \[ \]' "$d/tasks.md"; then echo a-implementer
  elif command -v gh >/dev/null && gh pr view "$1" --json state -q .state 2>/dev/null | grep -q OPEN; then echo attente-H4
  else echo a-relire
  fi
}

sed -n 's/^  \([^:]*\): *\[\(.*\)\].*/\1 \2/p' "$DEPS" | while read -r spec deps; do
  [[ $spec =~ ^[0-9]{3}(\.[0-9]+)?-[a-z0-9-]+$ ]] || { echo "usine : nom de spec invalide ignoré : $spec" >&2; continue; }
  slot=$(awk -v s="$spec" '$2 == s { print $1 }' "$REG" 2>/dev/null || true)
  wt="$WT_BASE/$spec"
  if on_main "$spec"; then step=livree
  elif [[ -n $slot && -d $wt ]]; then step=$(stage_in "$spec" "$wt")
  else
    step=prete
    for d in ${deps//,/ }; do on_main "$d" || step=bloquee; done
  fi
  printf '%s\t%s\t%s\t%s\n' "$spec" "$step" "${slot:--}" "$([[ -n $slot ]] && echo "$wt" || echo -)"
done
