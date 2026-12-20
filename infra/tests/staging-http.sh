#!/usr/bin/env bash
# SPEC 024, T017 et T018 : surface HTTP de la recette (http://<IP>:9091), avec le VRAI Caddyfile de recette
# et un vrai Mailpit, sans construire l'application (les amonts site et api sont absents : seules les réponses du proxy
# comptent ici). Réseau Docker temporaire, ports 127.0.0.1 seulement, tout est supprimé à la fin.
#   US2-1 / FR-007 : sans identifiants, 401        US2-2 / FR-008 : « ne pas indexer » partout
#   FR-006 : /__version = commit servi             US2-3 / FR-009 : un e-mail envoyé arrive dans la boîte de capture
# Le lien magique de bout en bout (API + base + e-mail) est vérifié à la main : quickstart.md, étape 4.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
caddy_image="${CADDY_IMAGE:-caddy:2}"
mailpit_image="$(sed -nE 's/^[[:space:]]*image:[[:space:]]*(axllent\/mailpit:[^[:space:]]+).*/\1/p' "$root/infra/compose.staging.yml" | head -1)"
suffix="$$"
net="cjd-staging-http-$suffix"
work="$(mktemp -d)"
port="${STAGING_TEST_PORT:-19091}"
commit=0123456789abcdef0123456789abcdef01234567
failures=0

cleanup() { docker rm -f "st-$suffix" "rp-$suffix" "mp-$suffix" >/dev/null 2>&1 || true; docker network rm "$net" >/dev/null 2>&1 || true; rm -rf "$work"; }
trap cleanup EXIT
pass() { echo "✓ $1"; }
fail() { echo "✗ $1"; failures=$((failures + 1)); }

# --- Identifiants de recette -----------------------------------------------------------------------------------
password="mot-de-passe-de-test"
hash="$(docker run --rm "$caddy_image" caddy hash-password --plaintext "$password")"

docker network create "$net" >/dev/null
# Faux « site » : renvoie ce que l'application reçoit du proxy.
printf ':4000 {\n\trespond "proto={header.X-Forwarded-Proto} auth=[{header.Authorization}]"\n}\n' > "$work/echo.Caddyfile"
docker run -d --name "st-$suffix" --network "$net" --network-alias site -v "$work/echo.Caddyfile":/etc/caddy/Caddyfile:ro "$caddy_image" >/dev/null
docker run -d --name "mp-$suffix" --network "$net" --network-alias mailpit -e MP_WEBROOT=/mailpit/ "$mailpit_image" >/dev/null
docker run -d --name "rp-$suffix" --network "$net" -p "127.0.0.1:$port:80" -e STAGING_COMMIT="$commit" \
  -e STAGING_AUTH_USER=recette -e "STAGING_AUTH_HASH=$hash" \
  -v "$root/infra/Caddyfile.staging":/etc/caddy/Caddyfile:ro -v "$root/infra/snippets.caddy":/etc/caddy/snippets.caddy:ro \
  -v "$root/infra/routes.caddy":/etc/caddy/routes.caddy:ro "$caddy_image" >/dev/null

curl_recette() { curl -s --max-time 15 "$@"; }
for _ in $(seq 1 60); do
  [[ "$(curl_recette -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/__version" 2>/dev/null || true)" == 401 ]] && break
  sleep 1
done
auth=(-u "recette:$password")

# --- US2-1, FR-007 ---------------------------------------------------------------------------------------------
h="$(curl_recette -o /dev/null -D - "http://127.0.0.1:$port/fr" | tr -d '\r' | tr '[:upper:]' '[:lower:]')"
if grep -q '^http/[0-9.]* 401' <<<"$h"; then pass "sans identifiants : 401"; else fail "sans identifiants : 401 attendu"; fi
if grep -q '^www-authenticate: basic' <<<"$h"; then pass "… avec un défi Basic"; else fail "défi Basic absent"; fi
code="$(curl_recette -o /dev/null -w '%{http_code}' -u "recette:mauvais" "http://127.0.0.1:$port/__version")"
if [[ "$code" == 401 ]]; then pass "mauvais mot de passe : 401"; else fail "mauvais mot de passe : $code au lieu de 401"; fi

# --- FR-006, US2-2, FR-008 -------------------------------------------------------------------------------------
body="$(curl_recette "${auth[@]}" "http://127.0.0.1:$port/__version")"
if [[ "$body" == "$commit" ]]; then pass "/__version : le commit servi"; else fail "/__version : « $body » au lieu de $commit"; fi
for path in /__version /fr /admin/ /mailpit/ /actuator/health; do
  h="$(curl_recette "${auth[@]}" -o /dev/null -D - "http://127.0.0.1:$port$path" | tr -d '\r' | tr '[:upper:]' '[:lower:]')"
if   grep -q '^x-robots-tag: noindex, nofollow' <<<"$h"; then pass "X-Robots-Tag noindex sur $path"; else fail "X-Robots-Tag absent sur $path"; fi
done
code="$(curl_recette "${auth[@]}" -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/actuator/health")"
if [[ "$code" == 404 ]]; then pass "/actuator : 404"; else fail "/actuator : $code au lieu de 404"; fi

body="$(curl_recette "${auth[@]}" "http://127.0.0.1:$port/fr")"
if [[ "$body" == "proto=http auth=[]" ]]; then pass "l'application voit http et ne reçoit pas le mot de passe de recette"; else fail "en-têtes reçus par l'application : $body"; fi

# --- US2-3, FR-009, SC-003 : l'e-mail arrive dans la boîte de capture, par la chaîne complète ----------------------
code="$(curl_recette "${auth[@]}" -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/mailpit/")"
if [[ "$code" == 200 ]]; then pass "interface Mailpit servie sous /mailpit/"; else fail "/mailpit/ : $code"; fi
curl_recette "${auth[@]}" -o /dev/null -X POST -H 'Content-Type: application/json' \
  -d '{"From":{"Email":"staging@localhost"},"To":[{"Email":"membre-reel@example.org"}],"Subject":"Lien de connexion de test","Text":"corps"}' \
  "http://127.0.0.1:$port/mailpit/api/v1/send"
messages="$(curl_recette "${auth[@]}" "http://127.0.0.1:$port/mailpit/api/v1/messages")"
if grep -q 'Lien de connexion de test' <<<"$messages"; then pass "le message est capturé (jamais remis à membre-reel@example.org)"; else fail "message absent de la boîte de capture"; fi

((failures == 0)) || { echo "$failures vérification(s) en échec."; exit 1; }
