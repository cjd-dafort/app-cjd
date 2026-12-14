#!/usr/bin/env bash
# SPEC 024 (T010, T017) : les Caddyfile sont valides dans les trois configurations, sans démarrer la pile.
#  1. production sans recette : aucun fichier caddy-sites/*.caddy, aucune variable STAGING_* (constitution VIII) ;
#  2. production avec recette : caddy-sites/staging.caddy copié depuis .disabled, identifiants définis ;
#  3. proxy interne de la recette (Caddyfile.staging).
# Nécessite Docker et l'image caddy (celle du proxy : web/Dockerfile).
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
image="${CADDY_IMAGE:-caddy:2}"
work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
failures=0

validate() { # $1 = libellé, $2 = dossier de configuration, $3 = fichier, reste = -e VAR=valeur
  local label="$1" dir="$2" file="$3"; shift 3
  if out="$(docker run --rm -v "$dir":/etc/caddy:ro "$@" "$image" caddy validate --config "/etc/caddy/$file" 2>&1)"; then
    echo "✓ $label"
  else
    echo "✗ $label : $out" | tail -5; failures=$((failures + 1))
  fi
}

cp "$root"/infra/Caddyfile "$root"/infra/Caddyfile.staging "$root"/infra/snippets.caddy "$root"/infra/routes.caddy "$work/"
mkdir "$work/caddy-sites"

validate "production sans recette (aucun site, aucune variable STAGING_*)" "$work" Caddyfile -e DOMAINE=cjd.example.mr
validate "proxy interne de la recette" "$work" Caddyfile.staging -e DOMAINE=cjd.example.mr -e STAGING_COMMIT=abc

cp "$root/infra/caddy-sites/staging.caddy.disabled" "$work/caddy-sites/staging.caddy"
# shellcheck disable=SC2016 # hash bcrypt de test littéral : les « $ » ne sont pas des variables
validate "production avec recette activée" "$work" Caddyfile -e DOMAINE=cjd.example.mr \
  -e STAGING_AUTH_USER=recette -e 'STAGING_AUTH_HASH=$2a$14$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ01234'

if ((failures > 0)); then exit 1; fi
