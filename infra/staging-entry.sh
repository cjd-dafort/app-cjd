#!/usr/bin/env bash
# Point d'entrée SSH de la recette (SPEC 024). Installé UNE FOIS à la main sur le serveur dans /opt/cjd-staging/bin/
# (propriétaire root, non modifiable par cjd-staging) ; la CI ne le remplace jamais. La clé SSH de la CI est restreinte à
# ce programme : command="/opt/cjd-staging/bin/staging-entry.sh",restrict ssh-ed25519 AAAA… recette-ci
#
# Commandes acceptées (SSH_ORIGINAL_COMMAND), rien d'autre :
#   sync                 archive tar sur l'entrée standard : copie les fichiers de déploiement (liste blanche) dans
#                        <racine>/infra ; ne touche jamais .env.staging ni .deploy-staging/
#   <sha 40 hex>|reset   lance <racine>/infra/deploy-staging.sh --from-ssh
# Codes : 0 réussi, 1 commande ou archive refusée.
#
# Variable utile aux tests : CJD_STAGING_ROOT (défaut /opt/cjd-staging).
set -euo pipefail

root="${CJD_STAGING_ROOT:-/opt/cjd-staging}"
infra="$root/infra"
max_bytes=1048576
files=(deploy-staging.sh compose.staging.yml Caddyfile.staging routes.caddy snippets.caddy .env.staging.example import-staging.sh)

refuse() { echo "staging-entry : $*" >&2; exit 1; }

work=
command_requested="${SSH_ORIGINAL_COMMAND:-}"

sync_files() {
  local archive name type count=0
  work="$(mktemp -d)"
  trap 'rm -rf "$work"' EXIT
  archive="$work/in.tar"
  # Une lecture de plus que la limite suffit à détecter un dépassement.
  head -c $((max_bytes + 1)) > "$archive"
  [[ "$(stat -c %s "$archive")" -le "$max_bytes" ]] || refuse "archive trop volumineuse"

  # Chaque entrée : fichier ordinaire (type « - »), nom exactement dans la liste blanche, sans doublon.
  local -A seen=()
  while IFS= read -r name; do
    [[ " ${files[*]} " == *" $name "* ]] || refuse "fichier hors liste : $name"
    [[ -z "${seen[$name]:-}" ]] || refuse "fichier en double : $name"
    seen[$name]=1
    count=$((count + 1))
  done < <(tar -tf "$archive" 2>/dev/null || refuse "archive illisible")
  [[ "$count" -gt 0 ]] || refuse "archive vide"
  while IFS= read -r type; do
    [[ "$type" == "-" ]] || refuse "seuls les fichiers ordinaires sont acceptés"
  done < <(tar -tvf "$archive" | cut -c1)

  mkdir "$work/out"
  tar -xf "$archive" -C "$work/out" --no-same-owner --no-same-permissions
  install -d -m 750 "$infra"
  for name in "${!seen[@]}"; do
    if [[ "$name" == *.sh ]]; then
      install -m 750 "$work/out/$name" "$infra/$name"
    else
      install -m 640 "$work/out/$name" "$infra/$name"
    fi
  done
  echo "SYNC OK $count fichier(s)"
}

if [[ "$command_requested" == "sync" ]]; then
  sync_files
elif [[ "$command_requested" =~ ^[0-9a-f]{40}$ || "$command_requested" == "reset" ]]; then
  [[ -x "$infra/deploy-staging.sh" ]] || refuse "deploy-staging.sh absent : la synchronisation n'a pas eu lieu"
  SSH_ORIGINAL_COMMAND="$command_requested" exec "$infra/deploy-staging.sh" --from-ssh
else
  refuse "commande refusée (attendu : sync, un commit de 40 hexadécimaux ou reset)"
fi
