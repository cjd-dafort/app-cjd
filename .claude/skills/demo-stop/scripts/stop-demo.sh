#!/usr/bin/env bash
# Arrête la pile C.J.D. locale : API (8080), site (4200), backoffice (4300), puis PostgreSQL et Mailpit.
# Ne touche qu'aux processus lancés depuis ce dépôt ; garde les données (docker compose stop, pas down -v).
# Usage : stop-demo.sh [--keep-docker]
set -uo pipefail

ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
KEEP_DOCKER=false; [[ "${1:-}" == "--keep-docker" ]] && KEEP_DOCKER=true

# PID en écoute sur un port (processus de l'utilisateur uniquement).
pids_on() { ss -ltnpH "sport = :$1" 2>/dev/null | grep -oE 'pid=[0-9]+' | cut -d= -f2 | sort -u; }

# Vrai si le processus (ou un de ses parents) a été lancé depuis le dépôt.
from_repo() {
  local pid=$1
  while [[ -n "$pid" && "$pid" != 1 && "$pid" != 0 ]]; do
    [[ "$(readlink "/proc/$pid/cwd" 2>/dev/null)" == "$ROOT"* ]] && return 0
    pid=$(awk '{print $4}' "/proc/$pid/stat" 2>/dev/null)
  done
  return 1
}

stop_port() { # port nom
  local port=$1 name=$2 pids found=false
  pids=$(pids_on "$port")
  if [[ -z "$pids" ]]; then
    if ss -ltnH "sport = :$port" | grep -q .; then
      echo "IGNORÉ : $name — le port $port est tenu par un autre programme (conteneur ou autre utilisateur), non arrêté."
    else
      echo "Déjà arrêté : $name ($port)"
    fi
    return
  fi
  for pid in $pids; do
    if from_repo "$pid"; then
      kill "$pid" 2>/dev/null && found=true
    else
      echo "IGNORÉ : $name — PID $pid sur le port $port ne vient pas de ce dépôt ($(ps -o comm= -p "$pid")), non arrêté."
    fi
  done
  if $found; then
    for _ in $(seq 1 20); do [[ -z "$(pids_on "$port")" ]] && break; sleep 1; done
    if [[ -n "$(pids_on "$port")" ]]; then
      for pid in $(pids_on "$port"); do from_repo "$pid" && kill -9 "$pid" 2>/dev/null; done
    fi
    echo "Arrêté : $name ($port)"
  fi
}

stop_port 4200 "Site"
stop_port 4300 "Backoffice"
stop_port 8080 "API"

# Le wrapper Maven survit parfois à la JVM : on le termine s'il vient du dépôt.
for pid in $(pgrep -f 'spring-boot:run' 2>/dev/null); do from_repo "$pid" && kill "$pid" 2>/dev/null; done

if $KEEP_DOCKER; then
  echo "PostgreSQL et Mailpit laissés en marche (--keep-docker)."
else
  docker compose -f "$ROOT/infra/compose.dev.yml" stop >/dev/null 2>&1 && echo "Arrêtés : PostgreSQL et Mailpit (données conservées)."
fi
