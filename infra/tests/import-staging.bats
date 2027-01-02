#!/usr/bin/env bats
# SPEC 038, T028 : infra/import-staging.sh sans Docker (un faux « docker » note ses appels). Fichiers vides : aucune donnée.

COMMIT=1111111111111111111111111111111111111111
FILES=(Adhesions.xlsx Versements.xlsx Entrees.xlsx Sorties.xlsx decisions.csv)

setup() {
  repo="$(cd "$BATS_TEST_DIRNAME/../.." && pwd)"
  work="$BATS_TEST_TMPDIR"
  mkdir -p "$work/bin" "$work/deploy" "$work/classeurs"
  cat > "$work/bin/docker" <<'EOF'
#!/usr/bin/env bash
echo "$*" >> "$FAKE_LOG"
exit "${FAKE_CODE:-0}"
EOF
  chmod +x "$work/bin/docker"
  echo "DB_PASSWORD=secret" > "$work/env"
  echo "STAGING_COMMIT=$COMMIT" > "$work/deploy/version.env"
  for f in "${FILES[@]}"; do : > "$work/classeurs/$f"; done
  export PATH="$work/bin:$PATH" FAKE_LOG="$work/docker.log" CJD_STAGING_ENV_FILE="$work/env" CJD_STAGING_DEPLOY_DIR="$work/deploy"
  : > "$FAKE_LOG"
  script="$repo/infra/import-staging.sh"
}

@test "à blanc : dossier en lecture seule, projet de recette, rien au journal, fichiers gardés" {
  run "$script" "$work/classeurs" --author=admin@example.org
  [ "$status" -eq 0 ]
  grep -q -- "-p cjd-staging -f .*compose.staging.yml" "$FAKE_LOG"
  grep -q -- "-v $work/classeurs:/import:ro api import-club-data /import --author=admin@example.org$" "$FAKE_LOG"
  grep -q -- "--user $(stat -c %u:%g "$work/classeurs") " "$FAKE_LOG"
  ! grep -q -- "--apply" "$FAKE_LOG"
  for f in "${FILES[@]}"; do [ -f "$work/classeurs/$f" ]; done
  [ "$(stat -c %a "$work/classeurs")" = 700 ]
}

@test "--apply réussi : les classeurs et leur dossier sont supprimés" {
  run "$script" "$work/classeurs" --author=admin@example.org --apply
  [ "$status" -eq 0 ]
  grep -q -- "--author=admin@example.org --apply$" "$FAKE_LOG"
  [ ! -e "$work/classeurs" ]
  [[ "$output" == *"supprimés"* ]]
}

@test "--apply en échec : le code est rendu et les fichiers restent pour corriger" {
  for code in 2 3; do
    FAKE_CODE=$code run "$script" "$work/classeurs" --author=admin@example.org --apply
    [ "$status" -eq "$code" ]
    [ -f "$work/classeurs/Adhesions.xlsx" ]
  done
}

@test "arguments invalides : code 1, docker jamais appelé" {
  run "$script"; [ "$status" -eq 1 ]
  run "$script" "$work/absent" --author=a@example.org; [ "$status" -eq 1 ]
  run "$script" "$work/classeurs"; [ "$status" -eq 1 ]
  run "$script" "$work/classeurs" --author=; [ "$status" -eq 1 ]
  run "$script" "$work/classeurs" --author=a@example.org --force; [ "$status" -eq 1 ]
  run "$script" "$work/classeurs" autre --author=a@example.org; [ "$status" -eq 1 ]
  [ ! -s "$FAKE_LOG" ]
}

@test "dossier incomplet, avec un lien ou autre chose que les classeurs : refusé, rien supprimé" {
  echo important > "$work/classeurs/notes.txt"
  run "$script" "$work/classeurs" --author=a@example.org --apply
  [ "$status" -eq 1 ]
  [ -f "$work/classeurs/notes.txt" ]
  rm "$work/classeurs/notes.txt" "$work/classeurs/decisions.csv"
  run "$script" "$work/classeurs" --author=a@example.org
  [ "$status" -eq 1 ]
  ln -s /etc/passwd "$work/classeurs/decisions.csv"
  run "$script" "$work/classeurs" --author=a@example.org
  [ "$status" -eq 1 ]
  [ ! -s "$FAKE_LOG" ]
}

@test "aucune version en service, ou déploiement en cours : rien n'est lancé" {
  echo "STAGING_COMMIT=" > "$work/deploy/version.env"
  run "$script" "$work/classeurs" --author=a@example.org
  [ "$status" -eq 1 ]
  echo "STAGING_COMMIT=$COMMIT" > "$work/deploy/version.env"
  exec 8>"$work/deploy/lock"; flock -n 8
  run "$script" "$work/classeurs" --author=a@example.org
  [ "$status" -eq 2 ]
  exec 8>&-
  [ ! -s "$FAKE_LOG" ]
}
