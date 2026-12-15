#!/usr/bin/env bash
# Usine logicielle (ADR-0010, lot 3) : un worktree et un emplacement de ports par spec.
#   scripts/usine/worktree.sh create <spec>   crée ../cjd-worktrees/<spec> sur la branche <spec>
#                                             (base : $USINE_BASE, main par défaut)
#   scripts/usine/worktree.sh list            emplacements occupés
#   scripts/usine/worktree.sh remove <spec>   retire le worktree et libère l'emplacement
#                                             (ne supprime ni la branche ni la base)
# Emplacement n (1..limite) : API 8080+10n, site 4200+10n, backoffice 4300+10n, base cjd_slot<n>.
set -euo pipefail

ROOT=$(git rev-parse --show-toplevel)
COMMON=$(cd "$ROOT" && git rev-parse --path-format=absolute --git-common-dir)
MAIN_ROOT=$(dirname "$COMMON")
DEPS="$MAIN_ROOT/.specify/usine/dependances.yml"
REG="$COMMON/usine-emplacements"
WT_BASE="${USINE_WORKTREES:-$(dirname "$MAIN_ROOT")/cjd-worktrees}"
COMPOSE="$MAIN_ROOT/infra/compose.dev.yml"
touch "$REG"

die() { echo "usine : $*" >&2; exit 1; }
valid_spec() { [[ $1 =~ ^[0-9]{3}(\.[0-9]+)?-[a-z0-9-]+$ ]] || die "nom de spec invalide : $1"; }
limit() { local l; l=$(sed -n 's/^limite_parallele: *\([0-9]*\).*/\1/p' "$DEPS"); ((l >= 1 && l <= 9)) || die "limite_parallele hors de 1..9"; echo "$l"; }
deps_of() { awk -v s="$1" -F': *' '$1 == "  " s { gsub(/[][]/, "", $2); gsub(/,/, " ", $2); print $2 }' "$DEPS"; }

check_deps() {
  valid_spec "$1"
  grep -qF "  $1:" "$DEPS" || die "$1 absent de .specify/usine/dependances.yml"
  local missing=()
  for d in $(deps_of "$1"); do
    valid_spec "$d"
    git -C "$MAIN_ROOT" cat-file -e "main:specs/$d" 2>/dev/null || missing+=("$d")
  done
  ((${#missing[@]} == 0)) || die "dépendances non fusionnées sur main : ${missing[*]}"
}

free_slot() {
  local max; max=$(limit)
  for ((n = 1; n <= max; n++)); do
    grep -q "^$n " "$REG" || { echo "$n"; return; }
  done
  die "limite de $max specs en parallèle atteinte (scripts/usine/worktree.sh list)"
}

write_env() { # $1 dossier, $2 emplacement, $3 spec
  local dir=$1 n=$2 api=$((8080 + 10 * $2))
  mkdir -p "$dir/.usine"
  cat > "$dir/.usine/env" <<ENV
# Généré par scripts/usine/worktree.sh — emplacement $n. Usage : source .usine/env
export USINE_SLOT=$n
export USINE_SPEC=$3
export SERVER_PORT=$api
export SITE_PORT=$((4200 + 10 * n))
export ADMIN_PORT=$((4300 + 10 * n))
export SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/cjd_slot$n
# Front : npm run start:site -- --port \$SITE_PORT --proxy-config ../.usine/proxy.conf.json
ENV
  cat > "$dir/.usine/proxy.conf.json" <<JSON
{
  "/api": { "target": "http://localhost:$api", "secure": false },
  "/media": { "target": "http://localhost:$api", "secure": false }
}
JSON
}

create_db() { # base dédiée, seulement si PostgreSQL de dev tourne
  local db="cjd_slot$1"
  if docker compose -f "$COMPOSE" exec -T db pg_isready -U cjd >/dev/null 2>&1; then
    docker compose -f "$COMPOSE" exec -T db psql -U cjd -tAc "select 1 from pg_database where datname='$db'" | grep -q 1 \
      || docker compose -f "$COMPOSE" exec -T db createdb -U cjd "$db"
    echo "base $db prête"
  else
    echo "PostgreSQL de dev arrêté : créer la base plus tard avec « createdb -U cjd $db »"
  fi
}

cmd_create() {
  local spec=${1:?usage : create <spec>}
  valid_spec "$spec"
  awk -v s="$spec" '$2 == s { f = 1 } END { exit !f }' "$REG" && die "$spec a déjà un emplacement"
  check_deps "$spec"
  local n dir="$WT_BASE/$spec"
  n=$(free_slot)
  mkdir -p "$WT_BASE"
  if git -C "$MAIN_ROOT" show-ref --verify --quiet "refs/heads/$spec"; then
    git -C "$MAIN_ROOT" worktree add "$dir" "$spec"
  else
    git -C "$MAIN_ROOT" worktree add -b "$spec" "$dir" "${USINE_BASE:-main}"
  fi
  echo "$n $spec" >> "$REG"
  write_env "$dir" "$n" "$spec"
  create_db "$n"
  echo "emplacement $n : $dir (API $((8080 + 10 * n)), site $((4200 + 10 * n)), backoffice $((4300 + 10 * n)))"
}

cmd_list() {
  [[ -s $REG ]] || { echo "aucun emplacement occupé (limite $(limit))"; return; }
  sort -n "$REG" | while read -r n spec; do
    echo "$n  $spec  API $((8080 + 10 * n))  site $((4200 + 10 * n))  backoffice $((4300 + 10 * n))"
  done
}

cmd_remove() {
  local spec=${1:?usage : remove <spec>}
  valid_spec "$spec"
  awk -v s="$spec" '$2 == s { f = 1 } END { exit !f }' "$REG" || die "$spec n'a pas d'emplacement"
  git -C "$MAIN_ROOT" worktree remove "$WT_BASE/$spec" # refuse si modifications non commitées
  awk -v s="$spec" '$2 != s' "$REG" > "$REG.tmp" && mv "$REG.tmp" "$REG"
  echo "emplacement libéré ; branche $spec et base conservées"
}

case "${1:-}" in
  create) cmd_create "${2:-}" ;;
  list) cmd_list ;;
  remove) cmd_remove "${2:-}" ;;
  *) sed -n '2,8p' "$0"; exit 1 ;;
esac
