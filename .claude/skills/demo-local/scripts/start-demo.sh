#!/usr/bin/env bash
# Lance la pile C.J.D. en local (PostgreSQL, Mailpit, API, site, backoffice) avec les données de démonstration :
# l'API les charge elle-même au démarrage (CJD_DEMO_MODE=true, SPEC 025).
# Usage : start-demo.sh [dossier_journaux]   — rejouable : un service déjà en écoute n'est pas relancé.
set -euo pipefail

ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
LOGS="${1:-${TMPDIR:-/tmp}/cjd-demo}"
mkdir -p "$LOGS"

listening() { ss -ltn 2>/dev/null | grep -qE "[:.]$1\b"; }

wait_for() { # port nom fichier_journal délai
  local port=$1 name=$2 log=$3 timeout=${4:-240} t=0
  until listening "$port"; do
    if (( t >= timeout )); then echo "ÉCHEC : $name n'écoute pas sur $port après ${timeout}s (journal : $log)"; tail -20 "$log"; exit 1; fi
    sleep 3; t=$((t + 3))
  done
  echo "OK : $name sur le port $port"
}

echo "== Services Docker (PostgreSQL 5432, Mailpit 8025)"
docker compose -f "$ROOT/infra/compose.dev.yml" up -d >/dev/null
wait_for 5432 PostgreSQL /dev/null 60
wait_for 8025 Mailpit /dev/null 60

echo "== API (8080)"
if listening 8080; then
  if curl -fsS http://localhost:8080/api/public/ping >/dev/null 2>&1; then
    echo "OK : API C.J.D. déjà lancée"
  else
    echo "ÉCHEC : le port 8080 est pris par un autre programme :"
    docker ps --format '{{.Names}}\t{{.Ports}}' | grep -E '0\.0\.0\.0:8080->' || ss -ltnp | grep -E ':8080\b'
    echo "Libérez-le (ex. docker stop <conteneur>) puis relancez."
    exit 2
  fi
else
  # CJD_MEDIA_SERVE : l'API sert /media (Caddy le fait en production) — sans lui, aucune image ne s'affiche.
  # CJD_COOKIE_SECURE=false : cookie de session accepté en http://localhost (voir web/README.md).
  # CJD_DEMO_MODE=true : données de démonstration chargées au démarrage (SPEC 025), jamais sous le profil prod.
  (cd "$ROOT/api" && CJD_DEMO_MODE=true CJD_MEDIA_SERVE=true CJD_COOKIE_SECURE=false nohup ./mvnw -q spring-boot:run >"$LOGS/api.log" 2>&1 &)
  t=0
  until curl -fsS http://localhost:8080/api/public/ping >/dev/null 2>&1; do
    if grep -qE 'APPLICATION FAILED|BUILD FAILURE|Application run failed' "$LOGS/api.log" 2>/dev/null || (( t >= 300 )); then
      echo "ÉCHEC : l'API n'a pas démarré (journal : $LOGS/api.log)"; grep -m1 -o 'Démonstration :.*' "$LOGS/api.log" || true
      tail -30 "$LOGS/api.log"; exit 1
    fi
    sleep 3; t=$((t + 3))
  done
  echo "OK : API sur le port 8080"
  grep -o 'Démonstration :.*' "$LOGS/api.log" | tail -1 || true
fi

echo "== Compte administrateur local (create-admin, sans effet s'il existe déjà)"
(cd "$ROOT/api" && ./mvnw -q spring-boot:run -Dspring-boot.run.arguments="create-admin admin@cjd.local Admin" \
  >"$LOGS/create-admin.log" 2>&1) && echo "OK : admin@cjd.local" || echo "ATTENTION : create-admin a échoué ($LOGS/create-admin.log)"

echo "== Site (4200) et backoffice (4300)"
listening 4200 || (cd "$ROOT/web" && nohup npm run start:site >"$LOGS/site.log" 2>&1 &)
listening 4300 || (cd "$ROOT/web" && nohup npm run start:admin >"$LOGS/admin.log" 2>&1 &)

wait_for 4200 Site "$LOGS/site.log"
wait_for 4300 Backoffice "$LOGS/admin.log"

cat <<EOF

Prêt.
  Site        http://localhost:4200/fr  ·  http://localhost:4200/ar
  Backoffice  http://localhost:4300/admin   (admin@cjd.local, lien de connexion dans Mailpit)
  Mailpit     http://localhost:8025
  API         http://localhost:8080
  Journaux    $LOGS
EOF
