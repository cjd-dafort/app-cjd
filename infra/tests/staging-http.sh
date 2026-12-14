#!/usr/bin/env bash
# SPEC 024, T017 et T018 : surface HTTP de la recette vue d'Internet, avec les VRAIS fichiers Caddy de production et de recette
# et un vrai Mailpit, sans construire l'application (les amonts site et api sont absents : seules les réponses du proxy
# comptent ici). Réseau Docker temporaire, ports 127.0.0.1 seulement, tout est supprimé à la fin.
#   US2-1 / FR-007 : sans identifiants, 401        US2-2 / FR-008 : « ne pas indexer » partout
#   FR-006 : /__version = commit servi             US2-3 / FR-009 : un e-mail envoyé arrive dans la boîte de capture
#   production : le domaine principal n'est ni protégé par le mot de passe de recette, ni marqué « ne pas indexer »
# Le lien magique de bout en bout (API + base + e-mail) est vérifié à la main : quickstart.md, étape 4.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
caddy_image="${CADDY_IMAGE:-caddy:2}"
mailpit_image="$(sed -nE 's/^[[:space:]]*image:[[:space:]]*(axllent\/mailpit:[^[:space:]]+).*/\1/p' "$root/infra/compose.staging.yml" | head -1)"
suffix="$$"
net="cjd-staging-http-$suffix"
work="$(mktemp -d)"
port="${STAGING_TEST_PORT:-18443}"
commit=0123456789abcdef0123456789abcdef01234567
failures=0

cleanup() { docker rm -f "st-$suffix" "rp-$suffix" "pp-$suffix" "mp-$suffix" >/dev/null 2>&1 || true; docker network rm "$net" >/dev/null 2>&1 || true; rm -rf "$work"; }
trap cleanup EXIT
pass() { echo "✓ $1"; }
fail() { echo "✗ $1"; failures=$((failures + 1)); }

# --- Configuration de production avec la recette activée -------------------------------------------------------
mkdir -p "$work/prod/caddy-sites"
cp "$root"/infra/{Caddyfile,snippets.caddy,routes.caddy} "$work/prod/"
cp "$root/infra/caddy-sites/staging.caddy.disabled" "$work/prod/caddy-sites/staging.caddy"
password="mot-de-passe-de-test"
hash="$(docker run --rm "$caddy_image" caddy hash-password --plaintext "$password")"

docker network create "$net" >/dev/null
# Faux « site » : renvoie ce que l'application reçoit du proxy.
printf ':4000 {\n\trespond "proto={header.X-Forwarded-Proto} auth=[{header.Authorization}]"\n}\n' > "$work/echo.Caddyfile"
docker run -d --name "st-$suffix" --network "$net" --network-alias site -v "$work/echo.Caddyfile":/etc/caddy/Caddyfile:ro "$caddy_image" >/dev/null
docker run -d --name "mp-$suffix" --network "$net" --network-alias mailpit -e MP_WEBROOT=/mailpit/ "$mailpit_image" >/dev/null
docker run -d --name "rp-$suffix" --network "$net" --network-alias staging-proxy -e STAGING_COMMIT="$commit" \
  -v "$root/infra/Caddyfile.staging":/etc/caddy/Caddyfile:ro -v "$root/infra/snippets.caddy":/etc/caddy/snippets.caddy:ro \
  -v "$root/infra/routes.caddy":/etc/caddy/routes.caddy:ro "$caddy_image" >/dev/null
docker run -d --name "pp-$suffix" --network "$net" -p "127.0.0.1:$port:443" \
  -e DOMAINE=localhost -e STAGING_AUTH_USER=recette -e "STAGING_AUTH_HASH=$hash" \
  -v "$work/prod":/etc/caddy:ro "$caddy_image" >/dev/null

curl_recette() { curl -s -k --max-time 15 --resolve "recette.localhost:$port:127.0.0.1" "$@"; }
curl_main() { curl -s -k --max-time 15 --resolve "localhost:$port:127.0.0.1" "$@"; }
for _ in $(seq 1 60); do
  [[ "$(curl_recette -o /dev/null -w '%{http_code}' "https://recette.localhost:$port/__version" 2>/dev/null || true)" == 401 ]] && break
  sleep 1
done
auth=(-u "recette:$password")

# --- US2-1, FR-007 ---------------------------------------------------------------------------------------------
h="$(curl_recette -o /dev/null -D - "https://recette.localhost:$port/fr" | tr -d '\r' | tr '[:upper:]' '[:lower:]')"
if grep -q '^http/[0-9.]* 401' <<<"$h"; then pass "sans identifiants : 401"; else fail "sans identifiants : 401 attendu"; fi
if grep -q '^www-authenticate: basic' <<<"$h"; then pass "… avec un défi Basic"; else fail "défi Basic absent"; fi
code="$(curl_recette -o /dev/null -w '%{http_code}' -u "recette:mauvais" "https://recette.localhost:$port/__version")"
if [[ "$code" == 401 ]]; then pass "mauvais mot de passe : 401"; else fail "mauvais mot de passe : $code au lieu de 401"; fi

# --- FR-006, US2-2, FR-008 -------------------------------------------------------------------------------------
body="$(curl_recette "${auth[@]}" "https://recette.localhost:$port/__version")"
if [[ "$body" == "$commit" ]]; then pass "/__version : le commit servi"; else fail "/__version : « $body » au lieu de $commit"; fi
for path in /__version /fr /admin/ /mailpit/ /actuator/health; do
  h="$(curl_recette "${auth[@]}" -o /dev/null -D - "https://recette.localhost:$port$path" | tr -d '\r' | tr '[:upper:]' '[:lower:]')"
if   grep -q '^x-robots-tag: noindex, nofollow' <<<"$h"; then pass "X-Robots-Tag noindex sur $path"; else fail "X-Robots-Tag absent sur $path"; fi
done
code="$(curl_recette "${auth[@]}" -o /dev/null -w '%{http_code}' "https://recette.localhost:$port/actuator/health")"
if [[ "$code" == 404 ]]; then pass "/actuator : 404"; else fail "/actuator : $code au lieu de 404"; fi

body="$(curl_recette "${auth[@]}" "https://recette.localhost:$port/fr")"
if [[ "$body" == "proto=https auth=[]" ]]; then pass "l'application voit https et ne reçoit pas le mot de passe de recette"; else fail "en-têtes reçus par l'application : $body"; fi

# --- US2-3, FR-009, SC-003 : l'e-mail arrive dans la boîte de capture, par la chaîne complète ----------------------
code="$(curl_recette "${auth[@]}" -o /dev/null -w '%{http_code}' "https://recette.localhost:$port/mailpit/")"
if [[ "$code" == 200 ]]; then pass "interface Mailpit servie sous /mailpit/"; else fail "/mailpit/ : $code"; fi
curl_recette "${auth[@]}" -o /dev/null -X POST -H 'Content-Type: application/json' \
  -d '{"From":{"Email":"staging@localhost"},"To":[{"Email":"membre-reel@example.org"}],"Subject":"Lien de connexion de test","Text":"corps"}' \
  "https://recette.localhost:$port/mailpit/api/v1/send"
messages="$(curl_recette "${auth[@]}" "https://recette.localhost:$port/mailpit/api/v1/messages")"
if grep -q 'Lien de connexion de test' <<<"$messages"; then pass "le message est capturé (jamais remis à membre-reel@example.org)"; else fail "message absent de la boîte de capture"; fi

# --- Production : le domaine principal est inchangé -------------------------------------------------------------
h="$(curl_main -o /dev/null -D - "https://localhost:$port/fr" | tr -d '\r' | tr '[:upper:]' '[:lower:]')"
if grep -q '^http/[0-9.]* 401' <<<"$h"; then fail "le domaine principal exige le mot de passe de recette"; else pass "le domaine principal n'est pas protégé par le mot de passe de recette"; fi
if grep -q '^x-robots-tag' <<<"$h"; then fail "le domaine principal est marqué noindex"; else pass "le domaine principal n'est pas marqué noindex"; fi
# Route servie par Caddy lui-même (l'amont « site » n'existe pas dans ce test : /fr renverrait une 502).
h="$(curl_main -o /dev/null -D - "https://localhost:$port/media/private/x" | tr -d '\r' | tr '[:upper:]' '[:lower:]')"
if grep -q '^strict-transport-security' <<<"$h"; then pass "le domaine principal garde ses en-têtes de sécurité"; else fail "en-têtes de sécurité absents du domaine principal"; fi

# --- Désactivation : sans staging.caddy, la production redémarre sans erreur et ne connaît plus la recette ------------
docker rm -f "pp-$suffix" >/dev/null
rm "$work/prod/caddy-sites/staging.caddy"
docker run -d --name "pp-$suffix" --network "$net" -p "127.0.0.1:$port:443" -e DOMAINE=localhost -v "$work/prod":/etc/caddy:ro "$caddy_image" >/dev/null
for _ in $(seq 1 30); do curl_main -o /dev/null "https://localhost:$port/fr" 2>/dev/null && break; sleep 1; done
code="$(curl_recette -o /dev/null -w '%{http_code}' "${auth[@]}" "https://recette.localhost:$port/__version" || true)"
if [[ "$code" != 200 ]]; then pass "staging.caddy retiré : la recette n'est plus servie"; else fail "la recette répond encore ($code)"; fi
if [[ "$(docker inspect -f '{{.State.Running}}' "pp-$suffix")" == true ]]; then pass "staging.caddy retiré : la production démarre sans variable STAGING_*"; else fail "la production ne démarre pas sans recette"; fi

((failures == 0)) || { echo "$failures vérification(s) en échec."; exit 1; }
