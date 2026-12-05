#!/usr/bin/env bash
# Fonctions communes du service de sauvegarde (SPEC 012). Sourcé par backup.sh, restore.sh, retention.sh.
# Rien de secret n'est jamais écrit dans le journal (ni mot de passe, ni URL de signal, ni clé).

BACKUP_DIR="${BACKUP_DIR:-/backups}"
DATA_MEDIA="${DATA_MEDIA:-/data/media}"
DATA_MAIL="${DATA_MAIL:-/data/mail}"
DATA_KUMA="${DATA_KUMA:-/data/kuma}"
AGE_KEY_FILE="${AGE_KEY_FILE:-/run/age.key}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

# Connexion à PostgreSQL par les variables standard de libpq.
export PGHOST="${PGHOST:-db}" PGUSER="${PGUSER:-cjd}" PGDATABASE="${PGDATABASE:-cjd}"
if [[ -n "${DB_PASSWORD:-}" ]]; then export PGPASSWORD="$DB_PASSWORD"; fi

log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }

# Nombre de jours depuis le 1970-01-01 d'une date AAAA-MM-JJ (algorithme « days from civil », sans dépendre de date -d).
day_number() {
  local y=$((10#${1:0:4})) m=$((10#${1:5:2})) d=$((10#${1:8:2}))
  ((m <= 2)) && y=$((y - 1))
  local era=$((y / 400)) yoe doy doe mp
  yoe=$((y - era * 400))
  mp=$(((m + 9) % 12))
  doy=$(((153 * mp + 2) / 5 + d - 1))
  doe=$((yoe * 365 + yoe / 4 - yoe / 100 + doy))
  echo $((era * 146097 + doe - 719468))
}

is_date() { [[ "$1" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]; }
