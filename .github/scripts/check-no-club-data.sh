#!/usr/bin/env bash
# SPEC 038 (US2-2) : le dépôt est public ; aucun classeur ni fichier de data/ ne doit être suivi par git.
set -euo pipefail
found="$(git -c core.quotePath=false ls-files | grep -iE '\.(xlsx|xlsm|xls|ods)$|^data/' || true)"
if [[ -n "$found" ]]; then
  printf 'Fichiers interdits dans le dépôt (données réelles possibles) :\n%s\n' "$found" >&2
  exit 1
fi
echo "Aucun classeur suivi par git."
