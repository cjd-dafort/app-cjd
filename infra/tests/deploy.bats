#!/usr/bin/env bats
# SPEC 012, T021 : infra/deploy.sh sans Docker (un faux « docker » dans le PATH note ses appels).

setup() {
  repo="$(cd "$BATS_TEST_DIRNAME/../.." && pwd)"
  work="$BATS_TEST_TMPDIR"
  mkdir -p "$work/bin"
  cat > "$work/bin/docker" <<'EOF'
#!/usr/bin/env bash
# Faux docker : note l'appel (avec la VERSION vue), échoue si FAKE_FAIL correspond à l'appel.
echo "VERSION=${VERSION:-} $*" >> "$FAKE_LOG"
if [[ -n "${FAKE_FAIL:-}" && "$*" == *"$FAKE_FAIL"* ]]; then exit 1; fi
exit 0
EOF
  chmod +x "$work/bin/docker"
  printf 'DOMAINE=localhost\nVERSION=1.0.0           # en service\nDB_PASSWORD=secret\n' > "$work/env"
  export PATH="$work/bin:$PATH" FAKE_LOG="$work/docker.log" CJD_ENV_FILE="$work/env" CJD_DEPLOY_DIR="$work/deploy"
  export ALERT_WEBHOOK_URL=""
  : > "$FAKE_LOG"
}

@test "version mal formée : code 1, rien touché" {
  for bad in "" "1.2" "v1.2.3" "1.2.3;rm -rf /" "1.2.3 " "../1.2.3" "1.2.3\$(id)"; do
    run "$repo/infra/deploy.sh" "$bad"
    [ "$status" -eq 1 ]
  done
  [ ! -s "$FAKE_LOG" ]
  grep -q '^VERSION=1.0.0 ' "$work/env"
}

@test "--from-ssh lit SSH_ORIGINAL_COMMAND et le valide" {
  SSH_ORIGINAL_COMMAND="1.2.3; reboot" run "$repo/infra/deploy.sh" --from-ssh
  [ "$status" -eq 1 ]
  [ ! -s "$FAKE_LOG" ]

  SSH_ORIGINAL_COMMAND="1.1.0" run "$repo/infra/deploy.sh" --from-ssh
  [ "$status" -eq 0 ]
  [[ "${lines[-1]}" =~ ^"DEPLOY OK 1.1.0 en " ]]
}

@test "succès : migration avec la nouvelle image avant la bascule ; seule la ligne VERSION= change" {
  run "$repo/infra/deploy.sh" 1.1.0
  [ "$status" -eq 0 ]
  [[ "${lines[-1]}" =~ ^"DEPLOY OK 1.1.0 en "[0-9]+" s"$ ]]
  grep -q '^VERSION=1.1.0 .*pull' "$FAKE_LOG"
  grep -q '^VERSION=1.1.0 .*run --rm --no-deps api migrate' "$FAKE_LOG"
  # la migration précède la bascule
  migrate_line="$(grep -n 'api migrate' "$FAKE_LOG" | cut -d: -f1)"
  up_line="$(grep -n 'up -d --wait --wait-timeout' "$FAKE_LOG" | head -1 | cut -d: -f1)"
  [ "$migrate_line" -lt "$up_line" ]
  diff <(printf 'DOMAINE=localhost\nVERSION=1.1.0\nDB_PASSWORD=secret\n') "$work/env"
}

@test "migration en échec : code 2, version inchangée, pas de bascule" {
  FAKE_FAIL="api migrate" run "$repo/infra/deploy.sh" 1.1.0
  [ "$status" -eq 2 ]
  [ "${lines[-1]}" = "DEPLOY FAILED 1.1.0 à l'étape migration, version en service : 1.0.0" ]
  grep -q '^VERSION=1.0.0 ' "$work/env"
  [ "$(grep -c 'up -d --wait --wait-timeout' "$FAKE_LOG")" -eq 0 ]
}

fake_curl() {
  printf '#!/usr/bin/env bash\necho "$*" >> "$FAKE_LOG.curl"\n' > "$work/bin/curl"
  chmod +x "$work/bin/curl"
}

@test "échec : alerte envoyée à ALERT_WEBHOOK_URL, lue dans .env" {
  fake_curl
  unset ALERT_WEBHOOK_URL
  echo 'ALERT_WEBHOOK_URL=https://kuma.example/api/push/abc   # alerte' >> "$work/env"
  FAKE_FAIL="api migrate" run "$repo/infra/deploy.sh" 1.1.0
  [ "$status" -eq 2 ]
  grep -q 'status=down' "$FAKE_LOG.curl"
  grep -q 'https://kuma.example/api/push/abc$' "$FAKE_LOG.curl"
}

@test "succès : aucune alerte" {
  fake_curl
  ALERT_WEBHOOK_URL=https://kuma.example/x run "$repo/infra/deploy.sh" 1.1.0
  [ "$status" -eq 0 ]
  [ ! -e "$FAKE_LOG.curl" ]
}

@test "nouvelle version non saine : retour à la précédente, code 2" {
  FAKE_FAIL="--wait-timeout" run "$repo/infra/deploy.sh" 1.1.0
  [ "$status" -eq 2 ]
  [ "${lines[-1]}" = "DEPLOY FAILED 1.1.0 à l'étape démarrage, version en service : 1.0.0" ]
  grep -q '^VERSION=1.0.0$' "$work/env"
  [ "$(grep -c 'up -d --wait --wait-timeout' "$FAKE_LOG")" -eq 2 ]
}

@test "bascule en deux temps : le proxy est recréé en dernier" {
  run "$repo/infra/deploy.sh" 1.1.0
  [ "$status" -eq 0 ]
  [ "$(grep 'up -d --wait --wait-timeout' "$FAKE_LOG" | tail -1 | awk '{ print $NF }')" = "proxy" ]
}

@test "déploiement déjà en cours : code 2, rien touché" {
  mkdir -p "$CJD_DEPLOY_DIR"
  exec 8>"$CJD_DEPLOY_DIR/lock"
  flock -n 8
  run "$repo/infra/deploy.sh" 1.1.0
  exec 8>&-
  [ "$status" -eq 2 ]
  [ ! -s "$FAKE_LOG" ]
  grep -q '^VERSION=1.0.0 ' "$work/env"
}
