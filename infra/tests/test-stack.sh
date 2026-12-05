#!/usr/bin/env bash
# Pile de production de test (SPEC 012) : compose.yml + compose.test.yml, domaine localhost, Mailpit, images
# construites localement. Utilisée par la CI (restore-test.yml) et le quickstart ; jamais sur le serveur.
#
#   infra/tests/test-stack.sh env      écrit le fichier de variables de test et affiche son chemin
#   infra/tests/test-stack.sh build    construit les images sous la version $VERSION_A (défaut 0.0.1)
#   infra/tests/test-stack.sh up       démarre la pile (version A) et attend qu'elle soit saine
#   infra/tests/test-stack.sh down     arrête la pile et supprime ses volumes
#   infra/tests/test-stack.sh compose … toute commande docker compose sur cette pile
#
# Les autres scripts de test sourcent ce fichier pour obtenir les mêmes variables (CJD_ENV_FILE, COMPOSE_FILE…).
set -euo pipefail

infra="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export CJD_DEPLOY_DIR="${CJD_DEPLOY_DIR:-$infra/.deploy/test}"
export CJD_ENV_FILE="$CJD_DEPLOY_DIR/test.env"
export COMPOSE_FILE="$infra/compose.yml:$infra/compose.test.yml"
export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-cjdtest}"
export VERSION_A="${VERSION_A:-0.0.1}" VERSION_B="${VERSION_B:-0.0.2}"

stack() { docker compose --project-directory "$infra" --env-file "$CJD_ENV_FILE" "$@"; }

# Clé age de TEST (jamais celle de production) : privée dans $CJD_DEPLOY_DIR/age.key, pour la restauration d'essai.
age_recipient() {
  if [[ ! -f "$CJD_DEPLOY_DIR/age.key" ]]; then
    docker run --rm --entrypoint age-keygen "ghcr.io/local/cjd-backup:$VERSION_A" > "$CJD_DEPLOY_DIR/age.key" 2>/dev/null
  fi
  sed -n 's/^# public key: //p' "$CJD_DEPLOY_DIR/age.key"
}

write_env() {
  mkdir -p "$CJD_DEPLOY_DIR" "$CJD_DEPLOY_DIR/backups-remote"
  # Valeurs de test seulement, régénérées à chaque appel ; le fichier est ignoré par git (infra/.deploy/).
  umask 077
  cat > "$CJD_ENV_FILE" <<EOF
DOMAINE=localhost
GHCR_COMPTE=local
VERSION=$VERSION_A
TZ=Africa/Nouakchott
DB_PASSWORD=$(openssl rand -hex 16)
MAIL_USER=app@localhost
MAIL_PASSWORD=$(openssl rand -hex 16)
STALWART_VERSION=v0.13.4
CJD_PREVIEW_SECRET=$(openssl rand -hex 32)
LOG_DRIVER=json-file
SMTP_HOST=mail
SMTP_PORT=1025
SMTP_AUTH=false
SMTP_STARTTLS=false
KUMA_VERSION=2.5.13
BACKUP_REMOTE=/backups-remote
BACKUP_AGE_RECIPIENT=$(age_recipient)
EOF
  if [[ -n "${TEST_STACK_EXTRA_ENV:-}" ]]; then printf '%s\n' "$TEST_STACK_EXTRA_ENV" >> "$CJD_ENV_FILE"; fi
}

# Retague les images construites de A vers une autre version (déploiement de B sans reconstruction).
tag_version() {
  local image
  for image in cjd-api cjd-site cjd-proxy cjd-backup; do
    docker tag "ghcr.io/local/$image:$VERSION_A" "ghcr.io/local/$image:$1"
  done
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  case "${1:-}" in
    env) write_env; echo "$CJD_ENV_FILE" ;;
    build)
      mkdir -p "$CJD_DEPLOY_DIR"
      docker build -q -t "ghcr.io/local/cjd-backup:$VERSION_A" "$infra/backup" >/dev/null
      [[ -f "$CJD_ENV_FILE" ]] || write_env
      VERSION="$VERSION_A" stack build ;;
    up) [[ -f "$CJD_ENV_FILE" ]] || write_env; stack up -d --wait --wait-timeout 300 ;;
    down) stack down -v --remove-orphans ;;
    compose) shift; stack "$@" ;;
    *) echo "Usage : test-stack.sh env|build|up|down|compose <arguments de docker compose>" >&2; exit 1 ;;
  esac
fi
