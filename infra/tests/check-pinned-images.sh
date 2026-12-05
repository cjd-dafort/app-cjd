#!/usr/bin/env bash
# FR-003 (spec 012) : en production, toute image est figée.
# - infra/compose.yml et compose.test.yml (images exécutées) : étiquette au moins « majeure.mineure » (p. ex. postgres:18.1)
#   ou variable ${…} figée dans .env ; jamais « latest » ni sans étiquette.
# - Dockerfile (images de base) : jamais « latest » ni sans étiquette ; une majeure seule est admise, car
#   chaque construction produit une image immuable publiée sous X.Y.Z.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
errors=0

check() { # $1 = fichier, $2 = référence d'image, $3 = « strict » pour exiger majeure.mineure
  local file="$1" ref="$2" strict="${3:-}" name tag
  name="${ref%%@*}"                       # une empreinte @sha256 est acceptée telle quelle
  if [[ "$ref" == *@sha256:* ]]; then return; fi
  if [[ "${name##*/}" != *:* ]]; then
    echo "✗ $file : image sans étiquette : $ref"; errors=$((errors + 1)); return
  fi
  tag="${name##*:}"
  if [[ "$tag" == "latest" || -z "$tag" ]]; then
    echo "✗ $file : étiquette flottante : $ref"; errors=$((errors + 1)); return
  fi
  # shellcheck disable=SC2016 # on cherche le texte littéral « ${ » d'une variable Compose
  if [[ -n "$strict" && "$tag" != *'${'* && "$tag" != *.* ]]; then
    echo "✗ $file : version majeure seule, à figer en majeure.mineure : $ref"; errors=$((errors + 1))
  fi
}

for compose_file in infra/compose.yml infra/compose.test.yml; do
  while read -r ref; do
    check "$compose_file" "$ref" strict
  done < <(sed -nE 's/^[[:space:]]*image:[[:space:]]*//p' "$root/$compose_file" \
    | sed -E 's/[[:space:]]+#.*$//; s/[[:space:]]+$//; s/^"(.*)"$/\1/' \
    | sed -E 's/\$\{([A-Z_]+)[^}]*\}/${\1}/g')   # ${VAR:?message} → ${VAR}
done

for dockerfile in "$root/api/Dockerfile" "$root/web/Dockerfile" "$root/infra/backup/Dockerfile"; do
  [[ -f "$dockerfile" ]] || continue
  while read -r ref; do
    case "$ref" in build | site | proxy) continue ;; esac   # étapes internes (FROM build …)
    check "${dockerfile#"$root"/}" "$ref"
  done < <(sed -nE 's/^FROM[[:space:]]+(--platform=[^[:space:]]+[[:space:]]+)?([^[:space:]]+).*/\2/p' "$dockerfile")
done

if ((errors > 0)); then
  echo "$errors image(s) non figée(s) (FR-003)."; exit 1
fi
echo "✓ Toutes les images sont figées."
