#!/usr/bin/env bash
# SPEC 012, FR-026 et FR-005 : quand le site ne répond pas (conteneur arrêté, bascule de version), Caddy sert la page de
# maintenance bilingue en 503, à ne pas mettre en cache, avec les mêmes en-têtes de sécurité que le reste du site.
# Prérequis : pile de test démarrée (infra/tests/test-stack.sh up). Le site est redémarré à la fin, même en échec.
set -euo pipefail
# shellcheck source=infra/tests/test-stack.sh
source "$(dirname "${BASH_SOURCE[0]}")/test-stack.sh"

failures=0
pass() { echo "✓ $1"; }
fail() { echo "✗ $1"; failures=$((failures + 1)); }
expect() { # $1 = texte, $2 = motif (grep -E, insensible à la casse), $3 = libellé
  if grep -qiE "$2" <<<"$1"; then pass "$3"; else fail "$3"; fi
}

work="$(mktemp -d)"
trap 'stack compose start site >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

stack compose stop site >/dev/null
for path in /fr /ar /fr/actualites; do
  curl -sk --max-time 15 -o "$work/body" -D "$work/headers" "https://localhost$path" >/dev/null || true
  h="$(tr -d '\r' < "$work/headers")"
  expect "$h" '^http/[0-9.]+ 503' "$path : 503 pendant l'arrêt du site"
  expect "$h" '^retry-after: 30$' "$path : Retry-After 30"
  expect "$h" '^cache-control: no-store' "$path : jamais mise en cache"
  expect "$h" "^content-security-policy: default-src 'self'" "$path : CSP gardée"
  expect "$h" '^strict-transport-security: max-age=31536000' "$path : HSTS gardé"
  expect "$h" '^x-content-type-options: nosniff' "$path : nosniff gardé"
  body="$(cat "$work/body")"
  expect "$body" 'lang="fr"' "$path : texte français"
  expect "$body" 'lang="ar"' "$path : texte arabe"
done

# Le backoffice (fichiers servis par Caddy) reste disponible : seule la partie rendue par le site est en maintenance.
code="$(curl -sk --max-time 15 -o /dev/null -w '%{http_code}' https://localhost/admin/)"
if [[ "$code" == 200 ]]; then pass "/admin/ reste servi (200)"; else fail "/admin/ reste servi (reçu $code)"; fi

stack compose start site >/dev/null
stack compose up -d --wait site >/dev/null
code="$(curl -sk --max-time 15 -o /dev/null -w '%{http_code}' https://localhost/fr)"
if [[ "$code" == 200 ]]; then pass "site redémarré : /fr répond 200"; else fail "site redémarré (reçu $code)"; fi

if ((failures > 0)); then echo "$failures contrôle(s) en échec."; exit 1; fi
echo "Page de maintenance conforme."
