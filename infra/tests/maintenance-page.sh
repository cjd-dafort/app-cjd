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
trap 'stack start api site >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

stack stop site >/dev/null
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

stack start site >/dev/null
stack up -d --wait site >/dev/null
code="$(curl -sk --max-time 15 -o /dev/null -w '%{http_code}' https://localhost/fr)"
if [[ "$code" == 200 ]]; then pass "site redémarré : /fr répond 200"; else fail "site redémarré (reçu $code)"; fi

# SPEC 008.2 : API arrêtée et site sans version en mémoire (redémarré) → le 503 du site est remplacé par la même page.
# L'API est arrêtée une fois le site en route, et le site redémarré sans ses dépendances : « start » la relancerait.
stack stop api >/dev/null
stack restart --no-deps site >/dev/null
# Attendre que le site réponde lui-même (503 sans API) : avant, le 503 viendrait du proxy et ne prouverait rien.
own=""
for _ in $(seq 60); do
  own="$(stack exec -T site wget -qO /dev/null --header 'Host: localhost' http://127.0.0.1:4000/fr 2>&1 || true)"
  if grep -q ' 503 ' <<<"$own"; then break; fi
  sleep 1
done
expect "$own" ' 503 ' "API arrêtée : le site lui-même répond 503"
curl -sk --max-time 15 -o "$work/body" -D "$work/headers" https://localhost/fr >/dev/null || true
h="$(tr -d '\r' < "$work/headers")"
expect "$h" '^http/[0-9.]+ 503' "API arrêtée : 503"
expect "$h" '^retry-after: 30$' "API arrêtée : Retry-After 30 (page du proxy)"
expect "$h" "^content-security-policy: default-src 'self'" "API arrêtée : CSP gardée"
expect "$(cat "$work/body")" '<h2 lang="ar" dir="rtl">' "API arrêtée : page statique, en arabe aussi"

stack start api >/dev/null
stack up -d --wait api site >/dev/null
code="$(curl -sk --max-time 15 -o /dev/null -w '%{http_code}' https://localhost/fr)"
if [[ "$code" == 200 ]]; then pass "API relancée : /fr répond 200"; else fail "API relancée (reçu $code)"; fi

if ((failures > 0)); then echo "$failures contrôle(s) en échec."; exit 1; fi
echo "Page de maintenance conforme."
