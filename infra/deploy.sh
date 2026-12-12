#!/usr/bin/env bash
# Mise en production d'une version (SPEC 012, US1 ; R-02, R-03 ; contracts/commands.md).
#
#   infra/deploy.sh X.Y.Z        à la main, sur le serveur
#   infra/deploy.sh --from-ssh   par la CI : la clé SSH restreinte force cette commande, la version vient de
#                                SSH_ORIGINAL_COMMAND (rien d'autre n'est exécutable avec cette clé)
#
# Étapes : verrou → pull → migration avec la NOUVELLE image (l'ancienne version sert toujours ; une migration en
# échec n'a aucun effet) → réécriture de la seule ligne VERSION= → up --wait (3 min) → sinon retour à la version
# précédente. Toute étape en échec après le verrou envoie une alerte (ALERT_WEBHOOK_URL).
# Codes : 0 réussi, 1 version invalide, 2 échec ou déploiement déjà en cours.
#
# Variables utiles aux tests : CJD_ENV_FILE (défaut infra/.env), CJD_DEPLOY_DIR (défaut infra/.deploy),
# COMPOSE_FILE (lu par Docker Compose, p. ex. compose.yml:compose.test.yml).
set -euo pipefail

infra="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
env_file="${CJD_ENV_FILE:-$infra/.env}"
state_dir="${CJD_DEPLOY_DIR:-$infra/.deploy}"
wait_timeout="${CJD_WAIT_TIMEOUT:-180}"
started=$SECONDS

log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }

# --- Version demandée ------------------------------------------------------------------------------------------
if [[ "${1:-}" == "--from-ssh" ]]; then
  version="${SSH_ORIGINAL_COMMAND:-}"
else
  version="${1:-}"
fi
if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Version invalide : attendu X.Y.Z (p. ex. 1.4.0). Usage : deploy.sh X.Y.Z" >&2
  exit 1
fi

# --- Un seul déploiement à la fois ------------------------------------------------------------------------------
mkdir -p "$state_dir"
exec 9>"$state_dir/lock"
if ! flock -n 9; then
  log "Un autre déploiement est en cours : rien n'a été touché."
  echo "DEPLOY FAILED $version à l'étape verrou, version en service : inchangée"
  exit 2
fi

# Valeur d'une variable du fichier .env (sans commentaire de fin de ligne ni guillemets).
env_value() {
  sed -nE "s/^$1=//p" "$env_file" | tail -1 | sed -E 's/[[:space:]]+#.*$//; s/^"(.*)"$/\1/; s/[[:space:]]+$//'
}
set_version() { # réécrit la seule ligne VERSION= (droits du fichier conservés)
  sed -i -E "s/^VERSION=.*/VERSION=$1/" "$env_file"
}

current="$(env_value VERSION)"
alert_url="${ALERT_WEBHOOK_URL:-$(env_value ALERT_WEBHOOK_URL)}"
compose() { docker compose --project-directory "$infra" --env-file "$env_file" "$@"; }

fail() { # $1 = étape, $2 = version en service
  local message="DEPLOY FAILED $version à l'étape $1, version en service : $2"
  if [[ -n "$alert_url" ]]; then
    curl -fsS -m 10 -o /dev/null -G --data-urlencode "status=down" --data-urlencode "msg=$message" "$alert_url" \
      || log "Alerte non envoyée (ALERT_WEBHOOK_URL injoignable)."
  fi
  echo "$message"
  exit 2
}

log "Déploiement de $version (en service : ${current:-aucune})."

log "Téléchargement des images $version."
VERSION="$version" compose pull --ignore-buildable --quiet || fail pull "$current"

log "Migration de la base avec l'image $version (l'ancienne version reste en service)."
compose up -d --wait db || fail migration "$current"
VERSION="$version" compose run --rm --no-deps api migrate || fail migration "$current"

log "Bascule vers $version."
set_version "$version"
# Deux temps : d'abord tout sauf le proxy (pendant ce temps, l'ancien proxy sert la page de maintenance en 503), puis
# le proxy, dont le remplacement ne coupe que quelques secondes (FR-010, FR-026 ; R-03).
mapfile -t app_services < <(compose config --services | grep -vx proxy || true)
if compose up -d --wait --wait-timeout "$wait_timeout" "${app_services[@]}" \
  && compose up -d --wait --wait-timeout "$wait_timeout" proxy; then
  log "Version $version en service et saine."
  echo "DEPLOY OK $version en $((SECONDS - started)) s"
  exit 0
fi

log "La version $version n'est pas saine après ${wait_timeout} s : retour à ${current:-aucune}."
if [[ -n "$current" ]]; then
  set_version "$current"
  compose up -d --wait --wait-timeout "$wait_timeout" || log "Le retour à $current n'est pas sain : intervention requise."
fi
fail "démarrage" "${current:-aucune}"
