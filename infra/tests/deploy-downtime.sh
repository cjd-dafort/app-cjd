#!/usr/bin/env bash
# SPEC 012, SC-001 et US1-4 : déployer B sur A en service avec deploy.sh, en interrogeant https://localhost/fr
# toutes les 0,5 s. Échec si la coupure cumulée atteint 30 s ou si le déploiement dure 10 min ou plus ; pendant la
# coupure, la réponse doit être une page de maintenance en 503 avec Retry-After : celle du proxy (statique, bilingue,
# Retry-After 30, FR-026) quand le site ne répond pas, ou celle du site (SPEC 008, Retry-After 60) quand seule l'API
# redémarre (research R-03, amendement).
# Prérequis : infra/tests/test-stack.sh build && infra/tests/test-stack.sh up (version A en service).
set -euo pipefail
# shellcheck source=infra/tests/test-stack.sh
source "$(dirname "${BASH_SOURCE[0]}")/test-stack.sh"

work="$(mktemp -d)"
trap 'kill "$poller" 2>/dev/null || true; rm -rf "$work"' EXIT
tag_version "$VERSION_B"

poll() {
  while :; do
    # Connexion refusée : curl écrit déjà « 000 » puis échoue ; on garde ce code sans en ajouter un second.
    : > "$work/headers"
    code="$(curl -sk -o "$work/body" -D "$work/headers" -w '%{http_code}' --max-time 2 https://localhost/fr || true)"
    code="${code:-000}"
    if [[ "$code" != "200" ]]; then
      verdict=maintenance-ko
      if [[ "$code" == "000" ]]; then verdict=proxy-swap; fi
      if [[ "$code" == "503" ]] && grep -qi '^retry-after: 30' "$work/headers" && grep -q 'lang="ar"' "$work/body"; then
        verdict=maintenance-proxy
      elif [[ "$code" == "503" ]] && grep -qi '^retry-after: [0-9]' "$work/headers"; then
        verdict=maintenance-site
      fi
      echo "$(date +%s.%N) $code $verdict" >> "$work/samples"
    else
      echo "$(date +%s.%N) 200 ok" >> "$work/samples"
    fi
    sleep 0.5
  done
}
: > "$work/samples"
poll & poller=$!

start=$SECONDS
"$(dirname "${BASH_SOURCE[0]}")/../deploy.sh" "$VERSION_B"
duration=$((SECONDS - start))
sleep 2; kill "$poller"; wait "$poller" 2>/dev/null || true

# Coupure cumulée : somme des intervalles qui commencent par une réponse autre que 200.
downtime="$(awk 'NR > 1 && previous != "200" { total += $1 - t } { t = $1; previous = $2 } END { printf "%.1f", total }' "$work/samples")"
bad="$(grep -c 'maintenance-ko' "$work/samples" || true)"
swap="$(awk '$3 == "proxy-swap"' "$work/samples" | wc -l)"
echo "Déploiement en ${duration} s ; coupure cumulée ${downtime} s ; réponses hors 200 sans page de maintenance : $bad"
echo "Réponses par code et nature :"
awk '{ print "  " $2, $3 }' "$work/samples" | sort | uniq -c

failures=0
if ((duration >= 600)); then echo "✗ déploiement de 10 min ou plus"; failures=$((failures + 1)); fi
if awk -v d="$downtime" 'BEGIN { exit !(d >= 30) }'; then echo "✗ coupure de 30 s ou plus"; failures=$((failures + 1)); fi
if ((bad > 0)); then echo "✗ réponses sans page de maintenance pendant la coupure"; failures=$((failures + 1)); fi
# Remplacement du conteneur proxy : connexion refusée quelques secondes (écart documenté, research R-03).
if ((swap > 20)); then echo "✗ remplacement du proxy de plus de 10 s"; failures=$((failures + 1)); fi
if ! grep -q "^VERSION=$VERSION_B$" "$CJD_ENV_FILE"; then echo "✗ VERSION non mise à jour"; failures=$((failures + 1)); fi
((failures == 0)) && echo "✓ Mise en production dans les objectifs (SC-001)."
exit $((failures > 0))
