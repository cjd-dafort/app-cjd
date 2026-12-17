#!/usr/bin/env bash
# shellcheck disable=SC2329 # fonctions appelées indirectement (trap, check)
# SPEC 012, US1-3 et FR-009 : une version dont une migration échoue n'a aucun effet. deploy.sh sort en code 2,
# la version en service répond sans interruption, le schéma est inchangé, une alerte est envoyée.
# Prérequis : pile de test en service (infra/tests/test-stack.sh up).
set -euo pipefail
# shellcheck source=infra/tests/test-stack.sh
source "$(dirname "${BASH_SOURCE[0]}")/test-stack.sh"

work="$(mktemp -d)"
cleanup() { kill "${poller:-}" "${alert_server:-}" 2>/dev/null || true; rm -rf "$work"; }
trap cleanup EXIT
broken="${VERSION_B%.*}.99"
tag_version "$broken"
current="$(sed -n 's/^VERSION=//p' "$CJD_ENV_FILE")"

# Migration invalide fournie par un dossier monté (la nouvelle image « contient » une migration cassée).
mkdir -p "$work/migrations"
echo 'ALTER TABLE table_that_does_not_exist ADD COLUMN x integer;' > "$work/migrations/V999__broken.sql"
cat > "$work/compose.broken.yml" <<EOF
services:
  api:
    environment:
      SPRING_FLYWAY_LOCATIONS: classpath:db/migration,filesystem:/extra-migrations
    volumes: ["$work/migrations:/extra-migrations:ro"]
EOF

# Faux récepteur d'alerte : note chaque requête reçue.
port=18099
python3 -c "
import http.server, sys
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        open(sys.argv[1], 'a').write(self.path + '\n'); self.send_response(200); self.end_headers()
    def log_message(self, *a): pass
http.server.HTTPServer(('127.0.0.1', $port), H).serve_forever()
" "$work/alerts" & alert_server=$!

migrations() { stack exec -T db psql -U cjd -d cjd -tAc 'select count(*) from flyway_schema_history'; }
before="$(migrations)"

: > "$work/samples"
( while :; do curl -sk -o /dev/null -w '%{http_code}\n' --max-time 2 https://localhost/fr >> "$work/samples" || echo 000 >> "$work/samples"; sleep 0.5; done ) &
poller=$!

set +e
COMPOSE_FILE="$COMPOSE_FILE:$work/compose.broken.yml" ALERT_WEBHOOK_URL="http://127.0.0.1:$port/alert" \
  "$(dirname "${BASH_SOURCE[0]}")/../deploy.sh" "$broken" | tee "$work/deploy.log"
status=${PIPESTATUS[0]}
set -e
kill "$poller"

failures=0
check() { # $1 = libellé, suite = commande
  local label="$1"; shift
  if "$@"; then echo "✓ $label"; else echo "✗ $label"; failures=$((failures + 1)); fi
}
exit_code_is_2() { [[ $status -eq 2 ]]; }
failed_at_migration() { grep -q "^DEPLOY FAILED $broken à l'étape migration" <<<"$(tail -1 "$work/deploy.log")"; }
version_unchanged() { grep -q "^VERSION=$current" "$CJD_ENV_FILE"; }
schema_unchanged() { [[ "$(migrations)" == "$before" ]]; }
site_never_down() { ! grep -qv '^200$' "$work/samples"; }
alert_sent() { grep -q '^/alert?status=down' "$work/alerts" 2>/dev/null; }

check "deploy.sh sort en code 2" exit_code_is_2
check "dernière ligne DEPLOY FAILED … migration" failed_at_migration
check "version en service inchangée ($current)" version_unchanged
check "schéma inchangé" schema_unchanged
check "aucune interruption du site" site_never_down
check "alerte envoyée" alert_sent
exit $((failures > 0))
