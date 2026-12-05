#!/usr/bin/env bash
# Point d'entrée de l'image cjd-backup (SPEC 012, contracts/commands.md) :
#   cron (défaut)   crond au premier plan : sauvegarde à BACKUP_CRON, signal de vie externe chaque minute
#   backup          sauvegarde immédiate
#   list            sauvegardes locales et distantes, réussies ou non
#   restore …       restauration (voir restore.sh)
set -euo pipefail
here=/opt/backup

case "${1:-cron}" in
  cron)
    export TZ="${TZ:-Africa/Nouakchott}"
    crontab="$(mktemp)"
    # crond ne transmet pas l'environnement aux tâches : on le fige dans un fichier lisible par root seul.
    umask 077
    export -p > /run/backup.env
    # crond lance chaque ligne avec /bin/sh (BusyBox) : le fichier, écrit par bash (« declare -x »), est relu par bash.
    job() { echo "/bin/bash -c '. /run/backup.env && exec $here/$1' > /proc/1/fd/1 2>&1"; }
    echo "${BACKUP_CRON:-0 3 * * *} $(job backup.sh)" > "$crontab"
    if [[ -n "${EXTERNAL_HEARTBEAT_URL:-}" ]]; then
      echo "* * * * * $(job heartbeat.sh)" >> "$crontab"
    fi
    crontab "$crontab" && rm -f "$crontab"
    echo "Sauvegarde planifiée : « ${BACKUP_CRON:-0 3 * * *} » ($TZ)."
    exec crond -f -l 8
    ;;
  backup) exec "$here/backup.sh" ;;
  restore) shift; exec "$here/restore.sh" "$@" ;;
  list)
    # shellcheck source=infra/backup/lib.sh
    source "$here/lib.sh"
    echo "Local ($BACKUP_DIR) :"
    for path in "$BACKUP_DIR"/*/; do
      [[ -d "$path" ]] || continue
      if [[ -f "$path/manifest.json" ]]; then state=réussie; else state="ratée ou en cours"; fi
      printf '  %s  %-18s %s\n' "$(basename "$path")" "$state" "$(du -sh "$path" | cut -f1)"
    done
    echo "Hors serveur ($BACKUP_REMOTE) :"
    done_dates="$(rclone lsf --files-only -R --include '*/manifest.json' "$BACKUP_REMOTE" | cut -d/ -f1)"
    rclone lsf --dirs-only "$BACKUP_REMOTE" | tr -d / | while read -r date; do
      if grep -qx "$date" <<<"$done_dates"; then echo "  $date  réussie"; else echo "  $date  ratée ou incomplète"; fi
    done
    ;;
  *) echo "Usage : cron | backup | list | restore <AAAA-MM-JJ|latest> [--force] [--from-local]" >&2; exit 1 ;;
esac
