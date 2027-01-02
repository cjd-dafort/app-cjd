#!/usr/bin/env bash
# SPEC 038 (US2-2) : le dépôt est public ; aucun classeur, export CSV ni fichier de data/ ne doit être suivi par git.
# Avec une base (PR), contrôle aussi chaque commit : un fichier ajouté puis retiré reste lisible dans l'historique.
#   check-no-club-data.sh [base]
set -euo pipefail
list="$(mktemp)"
trap 'rm -f "$list"' EXIT
git ls-files -z > "$list"
if [[ -n "${1:-}" ]]; then
  git log --no-renames --diff-filter=AM --name-only -z --format= "$1..HEAD" >> "$list"
fi
found="$(tr '\n\0' ' \n' < "$list" | sort -u | awk '{ sub(/^ +/, "") } tolower($0) ~ /\.(xlsx|xlsm|xlsb|xls|ods|csv|numbers)$|^data\//')"
if [[ -n "$found" ]]; then
  printf 'Fichiers interdits dans le dépôt (données réelles possibles) :\n%s\n' "$found" >&2
  exit 1
fi
echo "Aucun classeur ni fichier CSV dans le dépôt."
