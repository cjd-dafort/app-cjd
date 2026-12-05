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
for path in /admin/ /admin/index.html /admin/ngsw-worker.js /admin/ngsw.json /admin/manifest.webmanifest /admin/safety-worker.js; do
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

# --- Cache des médias publiés (FR-006) : un an, immuable (un fichier remplacé change de nom) ---------------------
# Il faut un média publié : lancé après les données de démonstration avec REQUIRE_MEDIA=1, le contrôle est obligatoire.
media="$(curl -s "${insecure[@]}" --max-time 15 "https://$host/fr" | grep -oE '/media/[A-Za-z0-9/_.-]+\.(webp|jpg|jpeg|png|svg)' \
  | grep -v '^/media/private/' | head -1 || true)"
if [[ -n "$media" ]]; then
  h="$(headers "https://$host$media")"
  expect_header "$h" '^http/[0-9.]+ 200' "$media répond 200"
  expect_header "$h" '^cache-control: public, max-age=31536000, immutable' "$media en cache long"
elif [[ "${REQUIRE_MEDIA:-0}" == 1 ]]; then
  fail "aucun média publié sur /fr (données de démonstration absentes ?)"
else
  echo "· aucun média publié : cache de /media contrôlé après les données de démonstration"
fi

# --- Compatibilité avec la CSP (FR-005) : tout script en ligne exécutable est autorisé par son empreinte ----------
# Un <script> sans src non listé dans « script-src » est bloqué : p. ex. le CSS critique d'Angular, activé par un script
# en ligne, laisserait la page sans styles. Les blocs de données (JSON, JSON-LD) ne sont pas exécutés.
inline_scripts_blocked() { # $1 = page HTML (fichier), $2 = en-tête CSP ; affiche les scripts non autorisés
  python3 - "$1" "$2" <<'PY'
import base64, hashlib, re, sys
html, csp = open(sys.argv[1], encoding="utf-8").read(), sys.argv[2]
for attrs, body in re.findall(r"<script(?![^>]*\bsrc=)([^>]*)>(.*?)</script>", html, re.S | re.I):
    if re.search(r'type="application/(ld\+)?json"', attrs, re.I):
        continue
    digest = "'sha256-" + base64.b64encode(hashlib.sha256(body.encode()).digest()).decode() + "'"
    if digest not in csp:
        print(f"<script{attrs}> (empreinte {digest} absente de la CSP)")
PY
}
page="$(mktemp)"
for path in /fr /ar /admin/; do
  csp="$(curl -s "${insecure[@]}" --max-time 15 -o "$page" -D - "https://$host$path" | tr -d '\r' \
    | sed -nE 's/^[Cc]ontent-[Ss]ecurity-[Pp]olicy: //p')"
  blocked="$(inline_scripts_blocked "$page" "$csp")"
  if [[ -z "$blocked" ]]; then pass "$path : scripts en ligne autorisés par la CSP"; else fail "$path : $blocked"; fi
done
rm -f "$page"

if ((failures > 0)); then echo "$failures contrôle(s) en échec."; exit 1; fi
echo "Surface HTTP conforme."
