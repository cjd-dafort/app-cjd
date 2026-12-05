#!/usr/bin/env bash
# Rétention des sauvegardes (SPEC 012, FR-014, R-10 ; data-model « Rétention »).
# Gardés : les dossiers réussis (avec manifest.json) de moins de RETENTION_DAYS jours ET, quoi qu'il arrive, le plus
# récent réussi. Supprimés : les autres réussis, et les dossiers sans manifeste (sauvegarde ratée) de plus d'un jour.
# N'est appelé qu'après une sauvegarde réussie (backup.sh) : une nuit ratée ne purge rien.
#
#   retention.sh local  <aujourd'hui AAAA-MM-JJ>
#   retention.sh remote <aujourd'hui AAAA-MM-JJ>
set -euo pipefail
# shellcheck source=infra/backup/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

# Lit sur l'entrée des lignes « AAAA-MM-JJ 1|0 » (1 = manifeste présent) ; écrit les dates à supprimer.
to_delete() {
  local today="$1" today_n latest="" date ok
  today_n="$(day_number "$today")"
  local -a lines=()
  while read -r date ok; do
    is_date "$date" || continue
    lines+=("$date $ok")
    if [[ "$ok" == 1 && "$date" > "$latest" ]]; then latest="$date"; fi
  done
  for line in "${lines[@]}"; do
    read -r date ok <<<"$line"
    local age=$((today_n - $(day_number "$date")))
    if [[ "$ok" == 1 ]]; then
      if [[ "$date" != "$latest" ]] && ((age >= RETENTION_DAYS)); then echo "$date"; fi
    elif ((age >= 1)); then
      echo "$date"
    fi
  done
}

local_inventory() {
  local path
  for path in "$BACKUP_DIR"/*/; do
    [[ -d "$path" ]] || continue
    path="${path%/}"
    if [[ -f "$path/manifest.json" ]]; then echo "${path##*/} 1"; else echo "${path##*/} 0"; fi
  done
}

remote_inventory() {
  local done_dates
  done_dates="$(rclone lsf --files-only -R --include '*/manifest.json' "$BACKUP_REMOTE" | cut -d/ -f1)"
  rclone lsf --dirs-only "$BACKUP_REMOTE" | tr -d / | while read -r date; do
    if grep -qx "$date" <<<"$done_dates"; then echo "$date 1"; else echo "$date 0"; fi
  done
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  where="${1:-}" today="${2:-}"
  is_date "$today" || { echo "Usage : retention.sh local|remote AAAA-MM-JJ" >&2; exit 1; }
  case "$where" in
    local)
      local_inventory | to_delete "$today" | while read -r date; do
        log "Purge locale : $date"; rm -rf "${BACKUP_DIR:?}/$date"
      done ;;
    remote)
      remote_inventory | to_delete "$today" | while read -r date; do
        log "Purge distante : $date"; rclone purge "$BACKUP_REMOTE/$date"
      done ;;
    *) echo "Usage : retention.sh local|remote AAAA-MM-JJ" >&2; exit 1 ;;
  esac
fi
