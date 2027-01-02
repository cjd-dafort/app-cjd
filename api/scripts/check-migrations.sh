#!/usr/bin/env bash
# Migrations dans l'ordre d'arrivée : une nouvelle migration porte un numéro supérieur à toutes celles de la base de
# comparaison, et une migration déjà livrée n'est ni modifiée, ni renommée, ni supprimée. Seul un changement de dossier
# est admis, à nom et contenu identiques : Flyway ne retient que le numéro, le nom et le contenu (SPEC 038).
# Usage : scripts/check-migrations.sh [<référence git>]   (défaut : origin/main)
set -euo pipefail
export LC_ALL=C
cd "$(git rev-parse --show-toplevel)"
base="${1:-origin/main}"
git rev-parse --verify --quiet "$base^{commit}" >/dev/null || { echo "Référence introuvable : $base" >&2; exit 1; }
failures=0

version() { basename "$1" | sed -nE 's/^V([0-9]+([._][0-9]+)*)__.*\.sql$/\1/p' | tr _ .; }

# Même nom et même contenu, ailleurs sous le même dossier : blob_of <référence> <dossier> <nom du fichier>
blob_of() { git ls-tree -r "$1" "$2/" | awk -F'\t' -v n="$3" '{ k = $1; sub(/.* /, "", k); f = $2; sub(/.*\//, "", f) } f == n { print k }'; }

moved() {
  local name before after
  name="$(basename "$2")"
  before="$(blob_of "$base" "$1" "$name")"
  after="$(blob_of HEAD "$1" "$name")"
  [[ -n "$before" && "$before" == "$after" ]]
}

for dir in api/src/main/resources/db/migration api/src/main/resources/db/demo; do
  max="$(git ls-tree -r --name-only "$base" "$dir/" | while read -r file; do version "$file"; done | sort -V | tail -1)"
  while IFS=$'\t' read -r status file; do
    v="$(version "$file")"
    [[ -n "$v" ]] || continue
    if [[ "$status" != M ]] && moved "$dir" "$file"; then continue; fi
    if [[ "$status" != A ]]; then
      echo "✗ $file : migration déjà livrée, modifiée ou supprimée ; en créer une nouvelle" >&2
      failures=$((failures + 1))
    elif [[ -n "$max" && ( "$v" == "$max" || "$(printf '%s\n%s\n' "$v" "$max" | sort -V | tail -1)" != "$v" ) ]]; then
      echo "✗ $file : numéro $v inférieur ou égal à $max, le dernier livré ; prendre le numéro suivant" >&2
      failures=$((failures + 1))
    fi
  done < <(git diff --no-renames --name-status "$base" HEAD -- "$dir")
done
((failures == 0)) || exit 1
echo "✓ migrations dans l'ordre d'arrivée"
