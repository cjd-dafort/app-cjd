#!/usr/bin/env bats
# SPEC 012, T032 : rétention des sauvegardes (FR-014, data-model « Rétention »).

setup() {
  repo="$(cd "$BATS_TEST_DIRNAME/../.." && pwd)"
  export BACKUP_DIR="$BATS_TEST_TMPDIR/backups"
  mkdir -p "$BACKUP_DIR"
  # shellcheck source=infra/backup/retention.sh
  source "$repo/infra/backup/retention.sh"
}

# Crée le dossier de la date $1 ; avec manifeste si $2 = ok.
night() { mkdir -p "$BACKUP_DIR/$1"; [[ "$2" == ok ]] && echo '{}' > "$BACKUP_DIR/$1/manifest.json"; return 0; }
dates_before() { # $1 = nombre de nuits, finissant le 2026-12-05
  python3 -c "
import datetime,sys
end=datetime.date(2026,12,5)
for i in range(int(sys.argv[1])-1,-1,-1): print(end-datetime.timedelta(days=i))" "$1"
}
remaining() { ls "$BACKUP_DIR" | sort | tr '\n' ' '; }

@test "calcul de jours : années bissextiles et changement d'année" {
  [ "$(( $(day_number 2026-01-01) - $(day_number 2025-12-31) ))" -eq 1 ]
  [ "$(( $(day_number 2024-03-01) - $(day_number 2024-02-28) ))" -eq 2 ]
  [ "$(day_number 1970-01-01)" -eq 0 ]
}

@test "20 nuits réussies : les 14 plus récentes sont gardées" {
  for d in $(dates_before 20); do night "$d" ok; done
  run "$repo/infra/backup/retention.sh" local 2026-12-05
  [ "$status" -eq 0 ]
  [ "$(ls "$BACKUP_DIR" | wc -l)" -eq 14 ]
  [ "$(ls "$BACKUP_DIR" | sort | head -1)" = "2026-11-22" ]
}

@test "16 dernières nuits ratées : la dernière réussie est gardée malgré son âge" {
  i=0
  for d in $(dates_before 20); do
    i=$((i + 1))
    if ((i <= 4)); then night "$d" ok; else night "$d" ko; fi
  done
  run "$repo/infra/backup/retention.sh" local 2026-12-05
  [ "$status" -eq 0 ]
  # 2026-11-19 est la dernière réussie ; parmi les ratées, seule celle du jour (moins d'un jour) reste.
  [ "$(remaining)" = "2026-11-19 2026-12-05 " ]
}

@test "dossier sans manifeste de plus d'un jour : supprimé ; celui du jour : gardé" {
  night 2026-12-03 ok
  night 2026-12-04 ko
  night 2026-12-05 ko
  run "$repo/infra/backup/retention.sh" local 2026-12-05
  [ "$(remaining)" = "2026-12-03 2026-12-05 " ]
}

@test "date invalide : refus, rien supprimé" {
  night 2020-01-01 ok
  run "$repo/infra/backup/retention.sh" local 05/12/2026
  [ "$status" -eq 1 ]
  [ -d "$BACKUP_DIR/2020-01-01" ]
}

@test "distant : même calcul, purge par rclone" {
  mkdir -p "$BATS_TEST_TMPDIR/bin"
  cat > "$BATS_TEST_TMPDIR/bin/rclone" <<'EOF'
#!/usr/bin/env bash
case "$*" in
  *"--include"*) printf '2026-11-01/manifest.json\n2026-12-04/manifest.json\n' ;;
  *"--dirs-only"*) printf '2026-11-01/\n2026-11-02/\n2026-12-04/\n' ;;
  purge*) echo "$2" >> "$RCLONE_LOG" ;;
esac
EOF
  chmod +x "$BATS_TEST_TMPDIR/bin/rclone"
  export PATH="$BATS_TEST_TMPDIR/bin:$PATH" RCLONE_LOG="$BATS_TEST_TMPDIR/purged" BACKUP_REMOTE="offsite:cjd"
  run "$repo/infra/backup/retention.sh" remote 2026-12-05
  [ "$status" -eq 0 ]
  [ "$(cat "$RCLONE_LOG" | tr '\n' ' ')" = "offsite:cjd/2026-11-01 offsite:cjd/2026-11-02 " ]
}
