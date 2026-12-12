#!/usr/bin/env bash
# Sauvegarde (SPEC 012, FR-011 à FR-014, FR-020 ; R-09). Lancée chaque nuit par crond, ou à la main :
#   docker compose run --rm backup backup
# Dossier BACKUP_DIR/AAAA-MM-JJ : db.dump.age, media.tar.zst.age, mail.tar.zst.age, kuma.tar.zst.age, puis
# manifest.json EN DERNIER (sa présence marque une sauvegarde complète). Chaque fichier est chiffré par age avec la clé
# PUBLIQUE seule. Copie hors serveur (rclone), purge (rétention), signal de vie : seulement si tout a réussi.
# Codes : 0 réussi, 2 échec (aucun signal de vie : la supervision alerte d'elle-même).
set -euo pipefail
here="$(dirname "${BASH_SOURCE[0]}")"
# shellcheck source=infra/backup/lib.sh
source "$here/lib.sh"

: "${BACKUP_AGE_RECIPIENT:?définir BACKUP_AGE_RECIPIENT (clé publique age)}"
: "${BACKUP_REMOTE:?définir BACKUP_REMOTE (remote rclone)}"

fail() { log "ÉCHEC de la sauvegarde : $1"; exit 2; }

today="$(date +%Y-%m-%d)"
dir="$BACKUP_DIR/$today"
started="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
log "Sauvegarde du $today."

# 1. Espace libre : au moins deux fois la dernière sauvegarde réussie (sinon un disque plein casserait tout).
last="$(find "$BACKUP_DIR" -mindepth 2 -maxdepth 2 -name manifest.json -printf '%h\n' 2>/dev/null | grep -v "/$today$" | sort | tail -1 || true)"
if [[ -n "$last" ]]; then
  need_kb=$(($(du -sk "$last" | cut -f1) * 2))
  free_kb="$(df -Pk "$BACKUP_DIR" | awk 'NR == 2 { print $4 }')"
  ((free_kb >= need_kb)) || fail "espace libre insuffisant (${free_kb} Ko libres, ${need_kb} Ko nécessaires)"
fi

rm -rf "$dir" && mkdir -p "$dir"
encrypt() { age -r "$BACKUP_AGE_RECIPIENT" -o "$1"; }

# 2. Base : instantané cohérent sans arrêter le site.
log "Base de données."
pg_dump -Fc | encrypt "$dir/db.dump.age" || fail "pg_dump"

# 3. Volumes : media ENTIER (dossier private/ compris : originaux et futurs justificatifs), messagerie, supervision.
archive() { # $1 = nom, $2 = dossier
  log "Volume $1."
  [[ -d "$2" ]] || fail "dossier $2 absent"
  # GNU tar sort en 1 quand un fichier change ou disparaît pendant la lecture (envoi de média en cours) : accepté ;
  # 2 et plus = vraie erreur.
  { tar -C "$2" -cf - --warning=no-file-changed --warning=no-file-removed .; (($? <= 1)); } \
    | zstd -q -T0 | encrypt "$dir/$1.tar.zst.age" || fail "archive $1"
}
archive media "$DATA_MEDIA"
archive mail "$DATA_MAIL"

# Supervision : sa base SQLite (WAL) change pendant que Uptime Kuma tourne ; une copie de fichiers pourrait être
# incohérente. Instantané par l'API de sauvegarde de SQLite (lecture seule : le volume est monté en lecture seule),
# puis le reste du volume, sans les fichiers vivants de la base (R-09, FR-011).
kuma_db="$DATA_KUMA/kuma.db"
if [[ -f "$kuma_db" ]]; then
  stage="$(mktemp -d)"
  trap 'rm -rf "$stage"' EXIT
  tar -C "$DATA_KUMA" -cf - --exclude=./kuma.db --exclude=./kuma.db-wal --exclude=./kuma.db-shm . \
    | tar -C "$stage" -xf - || fail "copie de la supervision"
  sqlite3 "file:$kuma_db?mode=ro" ".backup '$stage/kuma.db'" || fail "instantané de la base de supervision"
  archive kuma "$stage"
else
  archive kuma "$DATA_KUMA"
fi

# 4. Manifeste, en dernier.
files_json="$(cd "$dir" && for f in *.age; do
  printf '{"name":"%s","size":%s,"sha256":"%s"}\n' "$f" "$(stat -c %s "$f")" "$(sha256sum "$f" | cut -d' ' -f1)"
done | jq -s .)"
jq -n --arg date "$today" --arg startedAt "$started" --arg finishedAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  --arg appVersion "${APP_VERSION:-}" --argjson files "$files_json" \
  '{date: $date, startedAt: $startedAt, finishedAt: $finishedAt, appVersion: $appVersion, files: $files}' \
  > "$dir/manifest.json.tmp" && mv "$dir/manifest.json.tmp" "$dir/manifest.json"
log "Sauvegarde locale complète ($(du -sh "$dir" | cut -f1))."

# 5. Copie hors serveur ; le manifeste part en dernier, une copie interrompue reste donc « ratée » à distance.
log "Copie hors serveur."
rclone copy --exclude manifest.json "$dir" "$BACKUP_REMOTE/$today" || fail "copie hors serveur (sauvegarde locale gardée)"
rclone copyto "$dir/manifest.json" "$BACKUP_REMOTE/$today/manifest.json" || fail "copie du manifeste"

# 6. Purge (seulement après une sauvegarde réussie).
"$here/retention.sh" local "$today"
"$here/retention.sh" remote "$today" || log "Purge distante incomplète (sera reprise demain)."

# 7. Signal de vie (moniteur « push » de la supervision).
if [[ -n "${BACKUP_PUSH_URL:-}" ]]; then
  curl -fsS -m 15 -o /dev/null "$BACKUP_PUSH_URL" || log "Signal de vie non envoyé (supervision injoignable)."
fi
log "Sauvegarde du $today réussie."
