#!/usr/bin/env bash
# FR-003 (spec 012) : en production, toute image est figée.
# Toute image (infra/compose*.yml et FROM des Dockerfile) porte une version complète X.Y.Z (préfixe « v » et suffixe
# de variante admis : v0.13.4, 2.10.2, 25.0.2_10-jre) ou une empreinte @sha256. PostgreSQL numérote ses correctifs en
# « majeure.correctif » (18.6) : pour lui, X.Y est complet. Une « majeure »
# ou « majeure.mineure » reçoit encore des correctifs : c'est une étiquette flottante (FR-003).
# Une variable ${VAR} est vérifiée par sa valeur dans infra/.env.example (sauf VERSION, nos images X.Y.Z).
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
errors=0

example_value() { sed -nE "s/^$1=([^[:space:]]*).*/\1/p" "$root/infra/.env.example" | head -1; }

check() { # $1 = fichier, $2 = référence d'image
  local file="$1" ref="$2" name tag var
  name="${ref%%@*}"                       # une empreinte @sha256 est acceptée telle quelle
  if [[ "$ref" == *@sha256:* ]]; then return; fi
  if [[ "${name##*/}" != *:* ]]; then
    echo "✗ $file : image sans étiquette : $ref"; errors=$((errors + 1)); return
  fi
  tag="${name##*:}"
  if [[ "$tag" == "latest" || -z "$tag" ]]; then
    echo "✗ $file : étiquette flottante : $ref"; errors=$((errors + 1)); return
  fi
  # SPEC 024 : nos images de recette portent le commit exact (sha-<40 hexadécimaux>), jamais réécrit.
  # shellcheck disable=SC2016 # texte littéral « ${ » d'une variable Compose
  [[ "$tag" == 'sha-${STAGING_COMMIT}' ]] && return
  # shellcheck disable=SC2016 # on cherche le texte littéral « ${ » d'une variable Compose
  if [[ "$tag" =~ ^\$\{([A-Z_]+)\}$ ]]; then
    var="${BASH_REMATCH[1]}"
    [[ "$var" == VERSION ]] && return     # nos images, publiées sous X.Y.Z (release.yml)
    tag="$(example_value "$var")"
    [[ -n "$tag" ]] || { echo "✗ $file : $var absent de .env.example : $ref"; errors=$((errors + 1)); return; }
  fi
  local full='^v?[0-9]+\.[0-9]+\.[0-9]+([._-].*)?$'
  [[ "${name%:*}" =~ (^|/)postgres$ ]] && full='^[0-9]+\.[0-9]+([._-].*)?$'
  if [[ ! "$tag" =~ $full ]]; then
    echo "✗ $file : version incomplète (X.Y.Z attendu) : $ref → $tag"; errors=$((errors + 1))
  fi
}

for compose_file in infra/compose.yml infra/compose.test.yml infra/compose.staging.yml; do
  # shellcheck disable=SC2016 # ${\1} est un motif sed (remplacement), pas une variable du shell
  while read -r ref; do
    check "$compose_file" "$ref"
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
