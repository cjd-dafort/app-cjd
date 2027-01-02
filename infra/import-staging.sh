#!/usr/bin/env bash
# Charge les données réelles du club dans la RECETTE (SPEC 038). Lancé à la main sur le serveur, jamais par la CI
# (staging-entry.sh ne l'accepte pas) ; procédure : docs/runbooks/recette.md.
#
#   infra/import-staging.sh <dossier> --author=<e-mail d'un administrateur>            contrôle à blanc, n'écrit rien
#   infra/import-staging.sh <dossier> --author=<e-mail d'un administrateur> --apply    charge, puis supprime les fichiers
#
# Le dossier contient Adhesions.xlsx, Versements.xlsx, Entrees.xlsx, Sorties.xlsx et decisions.csv, rien d'autre. Il est
# monté en lecture seule et n'est lisible que par son propriétaire. La sortie ne va pas au journal du serveur : elle
# contient les totaux du club. Le conteneur lit les classeurs sous le compte de leur propriétaire, même avec sudo.
# Codes : ceux d'import-club-data (0 réussi, 1 usage, 2 refus ou échec, 3 anomalies bloquantes ; 4 chargé, mais fichiers
# à supprimer à la main).
#
# Variables utiles aux tests : CJD_STAGING_ENV_FILE, CJD_STAGING_DEPLOY_DIR (comme deploy-staging.sh).
set -euo pipefail

infra="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
env_file="${CJD_STAGING_ENV_FILE:-$infra/.env.staging}"
state_dir="${CJD_STAGING_DEPLOY_DIR:-$infra/.deploy-staging}"
state_file="$state_dir/version.env"
expected=(Adhesions.xlsx Versements.xlsx Entrees.xlsx Sorties.xlsx decisions.csv)

usage() { echo "$*" >&2; echo "Usage : import-staging.sh <dossier> --author=<e-mail> [--apply]" >&2; exit 1; }

folder="" author="" apply=()
for arg in "$@"; do
  case "$arg" in
    --apply) apply=(--apply) ;;
    --author=?*) author="$arg" ;;
    -*) usage "Option inconnue : $arg" ;;
    *) [[ -z "$folder" ]] || usage "Un seul dossier attendu."; folder="$arg" ;;
  esac
done
[[ -n "$folder" && -d "$folder" ]] || usage "Dossier des classeurs introuvable."
[[ -n "$author" ]] || usage "Indiquez l'administrateur : --author=<e-mail>."
folder="$(cd "$folder" && pwd -P)"
[[ "$folder" != *:* ]] || usage "Le nom du dossier ne doit pas contenir « : »."

# Le dossier est vidé après le chargement : il ne doit rien contenir d'autre que les fichiers attendus.
for name in "${expected[@]}"; do
  [[ -f "$folder/$name" && ! -L "$folder/$name" ]] || usage "Fichier absent : $name"
done
while IFS= read -r -d '' entry; do
  [[ " ${expected[*]} " == *" $(basename "$entry") "* ]] || usage "Le dossier contient autre chose que les classeurs : $(basename "$entry")"
done < <(find "$folder" -mindepth 1 -maxdepth 1 -print0)

grep -Eqs '^STAGING_COMMIT=[0-9a-f]{40}$' "$state_file" || usage "Aucune version de recette en service."

# Ni déploiement ni remise à zéro pendant le chargement (même verrou que deploy-staging.sh).
exec 9>"$state_dir/lock"
flock -n 9 || { echo "Un déploiement de recette est en cours : rien n'a été touché." >&2; exit 2; }

chmod go-rwx "$folder" "$folder"/*
override="$(mktemp)"
trap 'rm -f "$override"' EXIT
printf 'services: { api: { logging: { driver: none } } }\n' > "$override"

# Projet et fichier figés, comme deploy-staging.sh : ce script ne peut pas viser la production.
code=0
docker compose -p cjd-staging -f "$infra/compose.staging.yml" -f "$override" --project-directory "$infra" \
  --env-file "$env_file" --env-file "$state_file" \
  run --rm --no-deps -T --user "$(stat -c %u:%g "$folder")" -v "$folder:/import:ro" \
  api import-club-data /import "$author" "${apply[@]}" || code=$?

if [[ "$code" -ne 0 || ${#apply[@]} -eq 0 ]]; then
  if [[ "$code" -ne 0 ]]; then
    echo "Cet essai n'a rien chargé (code $code) ; les fichiers restent dans $folder." >&2
    echo "Si les données avaient déjà été chargées (essai interrompu), supprimez ce dossier." >&2
  fi
  exit "$code"
fi
if (cd "$folder" && rm -f -- "${expected[@]}") && rmdir "$folder"; then
  echo "Chargement terminé ; classeurs supprimés du serveur."
else
  echo "Chargement terminé, mais les classeurs sont encore sur le serveur : supprimez $folder." >&2
  exit 4
fi
