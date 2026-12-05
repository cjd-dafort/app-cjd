#!/usr/bin/env bash
# Surface HTTP vue d'Internet (SPEC 012, contracts/http-surface.md ; FR-004 à FR-006, FR-017).
# À lancer contre la pile de test démarrée (compose.yml + compose.test.yml, DOMAINE=localhost) :
#   infra/tests/http-surface.sh            # hôte par défaut : localhost
#   HOST=cjd.example.mr infra/tests/http-surface.sh   # contre un vrai domaine (sans -k : certificat public)
set -euo pipefail

host="${HOST:-localhost}"
insecure=(); [[ "$host" == "localhost" ]] && insecure=(-k)   # certificat interne de Caddy en test
failures=0

pass() { echo "✓ $1"; }
fail() { echo "✗ $1"; failures=$((failures + 1)); }

# Arguments curl en plus ; renvoie les en-têtes de la réponse, en minuscules
headers() { curl -s "${insecure[@]}" -o /dev/null -D - --max-time 15 "$@" | tr -d '\r' | tr '[:upper:]' '[:lower:]'; }
status() { curl -s "${insecure[@]}" -o /dev/null -w '%{http_code}' --max-time 15 "$@"; }

expect_header() { # $1 = en-têtes, $2 = motif (grep -E, minuscules), $3 = libellé
  if grep -qE "$2" <<<"$1"; then pass "$3"; else fail "$3"; fi
}

# --- Redirections (FR-004) ------------------------------------------------------------------------------------
h="$(headers "http://$host/fr")"
expect_header "$h" '^http/[0-9.]+ 30[18]' "HTTP redirige (301/308)"
expect_header "$h" "^location: https://$host/fr" "… vers HTTPS"

if [[ "$host" == "localhost" ]]; then
  h="$(headers --resolve "www.$host:443:127.0.0.1" "https://www.$host/fr")"
else
  h="$(headers "https://www.$host/fr")"
fi
expect_header "$h" '^http/[0-9.]+ 301' "www redirige (301)"
expect_header "$h" "^location: https://$host/fr" "… vers le domaine principal"

# --- En-têtes de sécurité (FR-005) ------------------------------------------------------------------------------
h="$(headers "https://$host/fr")"
expect_header "$h" '^http/[0-9.]+ 200' "/fr répond 200"
expect_header "$h" '^strict-transport-security: max-age=31536000' "HSTS d'un an"
expect_header "$h" "^content-security-policy: default-src 'self'" "CSP"
expect_header "$h" "^content-security-policy: .*frame-ancestors 'none'" "CSP frame-ancestors"
expect_header "$h" '^x-content-type-options: nosniff' "X-Content-Type-Options"
expect_header "$h" '^referrer-policy: strict-origin-when-cross-origin' "Referrer-Policy"
expect_header "$h" '^permissions-policy: ' "Permissions-Policy"
if grep -qE '^server: ' <<<"$h"; then fail "En-tête Server absent"; else pass "En-tête Server absent"; fi

# --- Chemins jamais servis (FR-017, SPEC 003 R-04) ------------------------------------------------------------
for path in /actuator /actuator/health /actuator/health/readiness /media/private/x.jpg; do
  code="$(status "https://$host$path")"
  if [[ "$code" == "404" ]]; then pass "$path → 404"; else fail "$path → 404 (reçu $code)"; fi
done

# --- Cache du backoffice (FR-006, SPEC 018) -------------------------------------------------------------------
for path in /admin/ /admin/index.html /admin/ngsw-worker.js /admin/ngsw.json /admin/manifest.webmanifest; do
  h="$(headers "https://$host$path")"
  expect_header "$h" '^cache-control: no-cache' "$path sans cache long"
done
chunk="$(curl -s "${insecure[@]}" --max-time 15 "https://$host/admin/" | grep -oE '(main|chunk|polyfills|styles)-[A-Za-z0-9_-]{8}\.(js|css)' | head -1 || true)"
if [[ -n "$chunk" ]]; then
  h="$(headers "https://$host/admin/$chunk")"
  expect_header "$h" '^cache-control: public, max-age=31536000, immutable' "/admin/$chunk en cache long"
else
  fail "aucun fichier à empreinte trouvé dans /admin/"
fi

# --- Compatibilité avec la CSP (FR-005) : aucun script en ligne exécutable dans les pages servies --------------
# Un <script> sans src est bloqué par « script-src 'self' » : p. ex. le CSS critique d'Angular, activé par un
# script en ligne, laisserait la page sans styles. Les blocs de données (JSON, JSON-LD) ne sont pas exécutés.
for path in /fr /ar /admin/; do
  inline="$(curl -s "${insecure[@]}" --max-time 15 "https://$host$path" \
    | grep -oiE '<script[^>]*>' | grep -viE '\bsrc=|type="application/(ld\+)?json"' || true)"
  if [[ -z "$inline" ]]; then pass "$path sans script en ligne"; else fail "$path : script en ligne bloqué par la CSP : $inline"; fi
done

if ((failures > 0)); then echo "$failures contrôle(s) en échec."; exit 1; fi
echo "Surface HTTP conforme."
