#!/usr/bin/env bash
# Déploiement de la recette (SPEC 024 ; contracts/commands.md). Même schéma que infra/deploy.sh, pour le projet Compose
# « cjd-staging » seulement : ce script ne peut ni lire infra/.env, ni viser compose.yml, ni toucher un conteneur ou un
# volume de la production (FR-012).
#
#   infra/deploy-staging.sh <sha>          déploie le commit (40 hexadécimaux ; images sha-<commit>)
#   infra/deploy-staging.sh reset          vide la base et les médias de la recette, redémarre sur le commit en service,
#                                          recrée les comptes (SPEC 025 recharge les données de démonstration)
#   infra/deploy-staging.sh --from-ssh     par la CI : la clé SSH restreinte force cette commande, l'argument vient de
#                                          SSH_ORIGINAL_COMMAND (rien d'autre n'est exécutable avec cette clé)
#
# Étapes d'un déploiement : verrou → pull → migration avec la NOUVELLE image (l'ancienne version sert toujours ; une
# migration en échec n'a aucun effet) → écriture de STAGING_COMMIT → up --wait → sinon retour au dernier commit déployé
# avec succès, SANS toucher à la base (compatibilité N-1). Toute étape en échec envoie une alerte (ALERT_WEBHOOK_URL).
# Codes : 0 réussi, 1 argument invalide, 2 échec ou déploiement déjà en cours.
#
# Variables utiles aux tests : CJD_STAGING_ENV_FILE (défaut infra/.env.staging), CJD_STAGING_DEPLOY_DIR (défaut
# infra/.deploy-staging), CJD_WAIT_TIMEOUT (défaut 180 s).
set -euo pipefail

infra="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
env_file="${CJD_STAGING_ENV_FILE:-$infra/.env.staging}"
state_dir="${CJD_STAGING_DEPLOY_DIR:-$infra/.deploy-staging}"
wait_timeout="${CJD_WAIT_TIMEOUT:-180}"
project=cjd-staging
started=$SECONDS

log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }

# --- Argument demandé ------------------------------------------------------------------------------------------
if [[ "${1:-}" == "--from-ssh" ]]; then
  arg="${SSH_ORIGINAL_COMMAND:-}"
else
  arg="${1:-}"
fi
if [[ ! "$arg" =~ ^[0-9a-f]{40}$ && "$arg" != "reset" ]]; then
  echo "Argument invalide : attendu un commit (40 hexadécimaux) ou « reset ». Usage : deploy-staging.sh <sha>|reset" >&2
  exit 1
fi

# --- Un seul déploiement à la fois -------------------------------------------------------------------------------
mkdir -p "$state_dir"
exec 9>"$state_dir/lock"
if ! flock -n 9; then
  log "Un autre déploiement de recette est en cours : rien n'a été touché."
  echo "DEPLOY FAILED $arg à l'étape verrou, version en service : inchangée"
  exit 2
fi

# Version en service : écrite dans son propre fichier, sous .deploy-staging/. Le compte de recette n'a besoin d'écrire
# nulle part ailleurs : infra/ (compose.yml, .env de production…) reste en lecture seule pour lui.
state_file="$state_dir/version.env"
[[ -f "$state_file" ]] || printf 'STAGING_COMMIT=\nSTAGING_PREVIOUS=\n' > "$state_file"

# Valeur d'une variable d'un fichier d'environnement (sans commentaire de fin de ligne ni guillemets).
env_value() { # $1 = nom, $2 = fichier (défaut : .env.staging)
  sed -nE "s/^$1=//p" "${2:-$env_file}" | tail -1 | sed -E 's/[[:space:]]+#.*$//; s/^"(.*)"$/\1/; s/[[:space:]]+$//'
}
set_var() { sed -i -E "s/^$1=.*/$1=$2/" "$state_file"; }

current="$(env_value STAGING_COMMIT "$state_file")"
alert_url="${ALERT_WEBHOOK_URL:-$(env_value ALERT_WEBHOOK_URL)}"
admin_emails="$(env_value STAGING_ADMIN_EMAILS)"
# Seule porte vers Docker Compose : projet et fichier figés (FR-012).
compose() { docker compose -p "$project" -f "$infra/compose.staging.yml" --env-file "$env_file" --env-file "$state_file" "$@"; }

fail() { # $1 = étape, $2 = version en service
  local message="DEPLOY FAILED $arg à l'étape $1, version en service : $2"
  if [[ -n "$alert_url" ]]; then
    curl -fsS -m 10 -o /dev/null -G --data-urlencode "status=down" --data-urlencode "msg=$message" "$alert_url" \
      || log "Alerte non envoyée (ALERT_WEBHOOK_URL injoignable)."
  fi
  echo "$message"
  exit 2
}

create_admins() { # SPEC 025 ne crée aucun compte : « create-admin » est la seule voie, sans effet sur un compte existant
  local email
  for email in $(tr -d '"' <<<"$admin_emails"); do
    compose run --rm --no-deps api create-admin "$email" || log "Compte $email non créé (create-admin en échec)."
  done
}

# VPS partagé avec la production : seules les images de recette de la version en service et de la précédente sont
# gardées. Jamais de « prune » global, jamais une image X.Y.Z.
remove_old_images() {
  local account image keep_a keep_b
  account="$(env_value GHCR_COMPTE)"
  keep_a="sha-$(env_value STAGING_COMMIT "$state_file")"
  keep_b="sha-$(env_value STAGING_PREVIOUS "$state_file")"
  while read -r image; do
    [[ "$image" =~ ^ghcr\.io/"$account"/cjd-(api|site|proxy):sha-[0-9a-f]{40}$ ]] || continue
    [[ "${image##*:}" == "$keep_a" || "${image##*:}" == "$keep_b" ]] && continue
    docker image rm "$image" >/dev/null || log "Image $image non supprimée."
  done < <(docker image ls --format '{{.Repository}}:{{.Tag}}' || true)
}

# --- Remise à zéro (US3) ---------------------------------------------------------------------------------------
if [[ "$arg" == "reset" ]]; then
  [[ -n "$current" ]] || fail "remise à zéro" "aucune"
  log "Remise à zéro de la recette (version en service : $current)."
  compose down --remove-orphans || fail "arrêt" "$current"
  for volume in "${project}_pgdata" "${project}_media"; do   # jamais un volume hors du préfixe cjd-staging_
    [[ "$volume" == cjd-staging_* ]] || fail "volume inattendu" "$current"
    if docker volume inspect "$volume" >/dev/null 2>&1; then docker volume rm "$volume" || fail "suppression de $volume" "$current"; fi
  done
  compose up -d --wait --wait-timeout "$wait_timeout" || fail "redémarrage" "$current"
  create_admins
  echo "RESET OK $current"
  exit 0
fi

# --- Déploiement (US1) -----------------------------------------------------------------------------------------
# Aucun déploiement réussi à ce jour (STAGING_COMMIT vide) : les comptes du backoffice sont à créer une fois la recette saine.

log "Déploiement de $arg (en service : ${current:-aucun})."

log "Téléchargement des images sha-$arg."
STAGING_COMMIT="$arg" compose pull --ignore-buildable --quiet || fail pull "${current:-aucun}"

log "Migration de la base avec l'image sha-$arg (l'ancienne version reste en service)."
STAGING_COMMIT="$arg" compose up -d --wait db || fail migration "${current:-aucun}"
STAGING_COMMIT="$arg" compose run --rm --no-deps api migrate || fail migration "${current:-aucun}"

log "Bascule vers $arg."
[[ -z "$current" ]] || set_var STAGING_PREVIOUS "$current"
set_var STAGING_COMMIT "$arg"
if compose up -d --wait --wait-timeout "$wait_timeout"; then
  [[ -n "$current" ]] || create_admins
  remove_old_images
  log "Version $arg en service et saine."
  echo "DEPLOY OK $arg en $((SECONDS - started)) s"
  exit 0
fi

log "La version $arg n'est pas saine après ${wait_timeout} s : retour à ${current:-aucune}."
if [[ -n "$current" ]]; then
  set_var STAGING_COMMIT "$current"   # la base est laissée telle quelle : l'ancienne version doit supporter la migration (N-1)
  compose up -d --wait --wait-timeout "$wait_timeout" || log "Le retour à $current n'est pas sain : intervention requise."
else
  set_var STAGING_COMMIT ""   # jamais déployé avec succès : ce commit ne doit pas passer pour la version en service
fi
fail "démarrage" "${current:-aucun}"
