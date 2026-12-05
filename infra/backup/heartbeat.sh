#!/usr/bin/env bash
# Signal de vie externe (SPEC 012, FR-019 ; « dead man's switch ») : lancé chaque minute par crond. Appelle
# EXTERNAL_HEARTBEAT_URL seulement si le site répond 200 vu depuis le serveur. Si le serveur entier tombe (ou le site),
# le signal cesse et le service externe alerte après sa période de grâce (5 min), sans dépendre de ce serveur.
set -euo pipefail
[[ -n "${EXTERNAL_HEARTBEAT_URL:-}" ]] || exit 0
: "${DOMAINE:?définir DOMAINE}"

# Le site est joint par le proxy sur le réseau interne quand il est résolu (chemin réel : Caddy, certificat, site,
# API) ; sinon par le nom public.
proxy_ip="${HEARTBEAT_PROXY_IP-$(getent hosts proxy 2>/dev/null | cut -d' ' -f1)}"
resolve=()
if [[ -n "$proxy_ip" ]]; then resolve=(--resolve "$DOMAINE:443:$proxy_ip"); fi
code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "${resolve[@]}" "https://$DOMAINE/fr" || true)"
if [[ "$code" == "200" ]]; then
  curl -fsS -m 15 -o /dev/null "$EXTERNAL_HEARTBEAT_URL" || true
fi
