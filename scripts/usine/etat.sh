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
VALIDATIONS="$COMMON/usine-validations"

on_main() { git -C "$MAIN_ROOT" cat-file -e "main:specs/$1" 2>/dev/null; }
# Porte ouverte : dernière validation de <spec> <porte> = empreinte actuelle du fichier (voir valider.sh).
gate_open() { # $1 spec, $2 porte, $3 fichier
  [[ -f $3 && -f $VALIDATIONS ]] || return 1
  local h; h=$(awk -v s="$1" -v g="$2" '$1 == s && $2 == g { h = $3 } END { print h }' "$VALIDATIONS")
  [[ -n $h && $h == "$(sha256sum "$3" | cut -d' ' -f1)" ]]
}

stage_in() { # $1 spec, $2 worktree
  local d="$2/specs/$1"
  if [[ ! -f $d/spec.md ]]; then echo a-specifier
  elif ! gate_open "$1" H1 "$d/spec.md"; then echo attente-H1
  elif [[ ! -f $d/tasks.md ]]; then echo a-planifier
  elif ! gate_open "$1" H2 "$d/plan.md"; then echo attente-H2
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
