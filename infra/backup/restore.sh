#!/usr/bin/env bash
# Restauration (SPEC 012, FR-015, FR-016 ; R-11 ; procédure : docs/runbooks/restauration.md).
#   docker compose run --rm -v /chemin/age.key:/run/age.key:ro restore <AAAA-MM-JJ|latest> [--force] [--from-local]
# La clé PRIVÉE n'est que montée le temps de la commande, jamais copiée. Les services api, site, proxy, mail et
# monitor doivent être arrêtés ; db doit tourner.
# Codes : 0 réussi, 1 refus (pile non vide sans --force, clé absente, usage), 2 échec (empreinte fausse, outil).
set -euo pipefail
# shellcheck source=infra/backup/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

usage() { echo "Usage : restore <AAAA-MM-JJ|latest> [--force] [--from-local]" >&2; exit 1; }
wanted="" force=0 from_local=0
for arg in "$@"; do
  case "$arg" in
    --force) force=1 ;;
    --from-local) from_local=1 ;;
    latest) wanted=latest ;;
    *) if is_date "$arg"; then wanted="$arg"; else usage; fi ;;
  esac
done
[[ -n "$wanted" ]] || usage
started=$SECONDS

[[ -r "$AGE_KEY_FILE" ]] || { echo "Clé privée absente : monter le fichier en $AGE_KEY_FILE (-v …:$AGE_KEY_FILE:ro)." >&2; exit 1; }

# 1. Choix et rapatriement du dossier.
if ((from_local)); then
  if [[ "$wanted" == latest ]]; then
    wanted="$(find "$BACKUP_DIR" -mindepth 2 -maxdepth 2 -name manifest.json -printf '%h\n' | sed 's|.*/||' | grep -E '^[0-9]{4}-' | sort | tail -1 || true)"
  fi
  src="$BACKUP_DIR/$wanted"
else
  : "${BACKUP_REMOTE:?définir BACKUP_REMOTE}"
  if [[ "$wanted" == latest ]]; then
    wanted="$(rclone lsf --files-only -R --include '*/manifest.json' "$BACKUP_REMOTE" | cut -d/ -f1 | sort | tail -1)"
  fi
  src="$BACKUP_DIR/restore-$wanted"
  log "Rapatriement de $wanted depuis la destination hors serveur."
  rclone copy "$BACKUP_REMOTE/$wanted" "$src" || { log "Rapatriement impossible."; exit 2; }
fi
[[ -n "$wanted" && -f "$src/manifest.json" ]] || { echo "Aucune sauvegarde réussie trouvée (${wanted:-aucune})." >&2; exit 2; }
# Un dossier mal nommé ou daté dans le futur n'est pas une sauvegarde de ce serveur (dépôt suspect à la destination).
if ! is_date "$wanted" || [[ "$wanted" > "$(date +%Y-%m-%d)" ]]; then
  echo "Dossier de sauvegarde refusé : « $wanted » n'est pas une date passée." >&2; exit 2
fi
log "Sauvegarde du $wanted (version $(jq -r '.appVersion // "?"' "$src/manifest.json"))."

# 2. Intégrité : chaque fichier doit avoir l'empreinte du manifeste.
while IFS=$'\t' read -r name sum; do
  if [[ "$(sha256sum "$src/$name" 2>/dev/null | cut -d' ' -f1)" != "$sum" ]]; then
    log "Empreinte fausse ou fichier absent : $name. Restauration annulée."; exit 2
  fi
done < <(jq -r '.files[] | [.name, .sha256] | @tsv' "$src/manifest.json")
log "Empreintes vérifiées."

# 3. Garde : ne jamais écraser une pile qui contient déjà des données, sauf demande explicite.
tables="$(psql -tAc "select count(*) from information_schema.tables where table_schema = 'public'")"
if ((force == 0)) && { ((tables > 0)) || [[ -n "$(find "$DATA_MEDIA" -mindepth 1 -print -quit 2>/dev/null)" ]]; }; then
  echo "La pile contient déjà des données ; relancer avec --force pour les écraser." >&2
  exit 1
fi

decrypt() { age -d -i "$AGE_KEY_FILE" "$1"; }

# 4. Base.
log "Restauration de la base."
decrypt "$src/db.dump.age" | pg_restore --clean --if-exists --no-owner -d "$PGDATABASE" || { log "pg_restore en échec."; exit 2; }

# 5. Volumes.
extract() { # $1 = nom, $2 = dossier
  log "Restauration du volume $1."
  find "$2" -mindepth 1 -delete
  decrypt "$src/$1.tar.zst.age" | zstd -d -q | tar -C "$2" -xf - || { log "Extraction de $1 en échec."; exit 2; }
}
extract media "$DATA_MEDIA"
extract mail "$DATA_MAIL"
extract kuma "$DATA_KUMA"

if ((from_local == 0)); then rm -rf "$src"; fi
log "Restauration du $wanted terminée en $((SECONDS - started)) s."
cat <<'EOF'
Contrôles à faire maintenant (docs/runbooks/restauration.md) :
  1. docker compose up -d --wait
  2. /fr et /ar affichent les contenus publiés ; une photo s'affiche ; un recadrage de photo fonctionne
  3. connexion au backoffice ; une boîte aux lettres s'ouvre ; la supervision a gardé ses moniteurs
  4. noter la restauration dans docs/runbooks/journal-restaurations.md
EOF
