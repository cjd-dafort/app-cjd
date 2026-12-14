#!/usr/bin/env bats
# SPEC 024, T011 et T021 : infra/deploy-staging.sh sans Docker (un faux « docker » dans le PATH note ses appels).

OLD=1111111111111111111111111111111111111111
NEW=2222222222222222222222222222222222222222

setup() {
  repo="$(cd "$BATS_TEST_DIRNAME/../.." && pwd)"
  work="$BATS_TEST_TMPDIR"
  mkdir -p "$work/bin"
  cat > "$work/bin/docker" <<'EOF'
#!/usr/bin/env bash
# Faux docker : note l'appel (avec le STAGING_COMMIT vu), échoue si FAKE_FAIL correspond à l'appel.
echo "STAGING_COMMIT=${STAGING_COMMIT:-} $*" >> "$FAKE_LOG"
if [[ -n "${FAKE_FAIL:-}" && "$*" == *"$FAKE_FAIL"* ]]; then exit 1; fi
exit 0
EOF
  chmod +x "$work/bin/docker"
  printf 'DOMAINE=localhost\nGHCR_COMPTE=club\nDB_PASSWORD=secret\nSTAGING_ADMIN_EMAILS="a@example.org b@example.org"\n' > "$work/env"
  cp "$work/env" "$work/env.orig"
  mkdir -p "$work/deploy"
  state="$work/deploy/version.env"
  printf 'STAGING_COMMIT=%s\nSTAGING_PREVIOUS=\n' "$OLD" > "$state"
  export PATH="$work/bin:$PATH" FAKE_LOG="$work/docker.log" CJD_STAGING_ENV_FILE="$work/env" CJD_STAGING_DEPLOY_DIR="$work/deploy"
  export ALERT_WEBHOOK_URL=""
  : > "$FAKE_LOG"
}

fake_curl() {
  printf '#!/usr/bin/env bash\necho "$*" >> "$FAKE_LOG.curl"\n' > "$work/bin/curl"
  chmod +x "$work/bin/curl"
}

@test "argument mal formé : code 1, rien touché" {
  for bad in "" "reset2" "abc" "${NEW:0:39}" "${NEW}0" "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" "${NEW:0:39}g" "$NEW;reboot" "../$NEW" "\$(id)"; do
    run "$repo/infra/deploy-staging.sh" "$bad"
    [ "$status" -eq 1 ]
  done
  [ ! -s "$FAKE_LOG" ]
  grep -q "^STAGING_COMMIT=$OLD$" "$state"
}

@test "--from-ssh lit SSH_ORIGINAL_COMMAND et le valide" {
  SSH_ORIGINAL_COMMAND="$NEW; reboot" run "$repo/infra/deploy-staging.sh" --from-ssh
  [ "$status" -eq 1 ]
  [ ! -s "$FAKE_LOG" ]

  SSH_ORIGINAL_COMMAND="$NEW" run "$repo/infra/deploy-staging.sh" --from-ssh
  [ "$status" -eq 0 ]
  [[ "${lines[-1]}" =~ ^"DEPLOY OK $NEW en " ]]
}

@test "succès : migration avec le nouveau commit avant la bascule ; l'ancien devient STAGING_PREVIOUS" {
  run "$repo/infra/deploy-staging.sh" "$NEW"
  [ "$status" -eq 0 ]
  [[ "${lines[-1]}" =~ ^"DEPLOY OK $NEW en "[0-9]+" s"$ ]]
  grep -q "^STAGING_COMMIT=$NEW .*pull" "$FAKE_LOG"
  grep -q "^STAGING_COMMIT=$NEW .*run --rm --no-deps api migrate" "$FAKE_LOG"
  migrate_line="$(grep -n 'api migrate' "$FAKE_LOG" | cut -d: -f1)"
  up_line="$(grep -n 'up -d --wait --wait-timeout' "$FAKE_LOG" | head -1 | cut -d: -f1)"
  [ "$migrate_line" -lt "$up_line" ]
  grep -q "^STAGING_COMMIT=$NEW" "$state"
  grep -q "^STAGING_PREVIOUS=$OLD$" "$state"
  diff "$work/env.orig" "$work/env"   # .env.staging n'est jamais réécrit
  # base déjà présente : aucun compte recréé
  [ "$(grep -c 'create-admin' "$FAKE_LOG")" -eq 0 ]
}

@test "premier démarrage (aucun déploiement réussi) : un compte créé par adresse de STAGING_ADMIN_EMAILS" {
  sed -i 's/^STAGING_COMMIT=.*/STAGING_COMMIT=/' "$state"
  run "$repo/infra/deploy-staging.sh" "$NEW"
  [ "$status" -eq 0 ]
  grep -q 'run --rm --no-deps api create-admin a@example.org' "$FAKE_LOG"
  grep -q 'run --rm --no-deps api create-admin b@example.org' "$FAKE_LOG"
}

@test "migration en échec : code 2, commit inchangé, pas de bascule, alerte" {
  fake_curl
  ALERT_WEBHOOK_URL=https://kuma.example/push/x FAKE_FAIL="api migrate" run "$repo/infra/deploy-staging.sh" "$NEW"
  [ "$status" -eq 2 ]
  [ "${lines[-1]}" = "DEPLOY FAILED $NEW à l'étape migration, version en service : $OLD" ]
  grep -q "^STAGING_COMMIT=$OLD$" "$state"
  [ "$(grep -c 'up -d --wait --wait-timeout' "$FAKE_LOG")" -eq 0 ]
  grep -q 'kuma.example/push/x' "$FAKE_LOG.curl"
}

@test "démarrage en échec : retour au dernier commit sain sans toucher à la base, code 2, alerte" {
  fake_curl
  # « up --wait-timeout » échoue tant que le fichier d'environnement désigne le nouveau commit ; le retour réussit
  cat > "$work/bin/docker" <<'EOF'
#!/usr/bin/env bash
echo "STAGING_COMMIT=${STAGING_COMMIT:-} $*" >> "$FAKE_LOG"
if [[ "$*" == *"--wait-timeout"* ]] && grep -q '^STAGING_COMMIT=2222222222222222222222222222222222222222' "$CJD_STAGING_DEPLOY_DIR/version.env"; then exit 1; fi
exit 0
EOF
  ALERT_WEBHOOK_URL=https://kuma.example/push/x run "$repo/infra/deploy-staging.sh" "$NEW"
  [ "$status" -eq 2 ]
  [ "${lines[-1]}" = "DEPLOY FAILED $NEW à l'étape démarrage, version en service : $OLD" ]
  grep -q "^STAGING_COMMIT=$OLD" "$state"
  # la base n'est ni restaurée ni vidée (FR-004)
  ! grep -q 'volume rm\|down' "$FAKE_LOG"
  grep -q 'kuma.example/push/x' "$FAKE_LOG.curl"
}

@test "premier déploiement en échec : STAGING_COMMIT reste vide, les comptes seront créés au suivant" {
  sed -i 's/^STAGING_COMMIT=.*/STAGING_COMMIT=/' "$state"
  FAKE_FAIL="--wait-timeout" run "$repo/infra/deploy-staging.sh" "$NEW"
  [ "$status" -eq 2 ]
  grep -q '^STAGING_COMMIT=$' "$state"
  [ "$(grep -c 'create-admin' "$FAKE_LOG")" -eq 0 ]
}

@test "premier déploiement : la base démarre avec le commit demandé (Compose refuse un STAGING_COMMIT vide)" {
  sed -i 's/^STAGING_COMMIT=.*/STAGING_COMMIT=/' "$state"
  run "$repo/infra/deploy-staging.sh" "$NEW"
  [ "$status" -eq 0 ]
  grep -q "^STAGING_COMMIT=$NEW .*up -d --wait db" "$FAKE_LOG"
}

@test "images de recette : seules la courante et la précédente sont gardées sur le serveur" {
  cat > "$work/bin/docker" <<EOF
#!/usr/bin/env bash
echo "STAGING_COMMIT=\${STAGING_COMMIT:-} \$*" >> "$FAKE_LOG"
if [[ "\$1 \$2" == "image ls" ]]; then
  printf '%s\n' ghcr.io/club/cjd-api:sha-$NEW ghcr.io/club/cjd-api:sha-$OLD \\
    ghcr.io/club/cjd-api:sha-3333333333333333333333333333333333333333 ghcr.io/club/cjd-api:1.2.0 postgres:18.6
fi
EOF
  run "$repo/infra/deploy-staging.sh" "$NEW"
  [ "$status" -eq 0 ]
  [ "$(grep -c 'image rm' "$FAKE_LOG")" -eq 1 ]
  grep -q 'image rm ghcr.io/club/cjd-api:sha-3333' "$FAKE_LOG"
}

@test "verrou déjà pris : code 2, rien touché" {
  exec 8>"$work/deploy/lock"
  flock -n 8
  run "$repo/infra/deploy-staging.sh" "$NEW"
  [ "$status" -eq 2 ]
  [[ "${lines[-1]}" =~ "verrou" ]]
  [ ! -s "$FAKE_LOG" ]
  grep -q "^STAGING_COMMIT=$OLD$" "$state"
}

@test "FR-012 : toute commande Compose vise le seul projet cjd-staging ; aucun autre appel à Docker" {
  run "$repo/infra/deploy-staging.sh" "$NEW"
  [ "$status" -eq 0 ]
  while read -r line; do
    cmd="${line#STAGING_COMMIT=* }"
    case "$cmd" in
      "compose -p cjd-staging -f "*"/infra/compose.staging.yml --env-file $work/env --env-file $work/deploy/version.env "*) ;;
      "image ls "*) ;;
      *) echo "appel hors périmètre : $cmd"; return 1 ;;
    esac
  done < "$FAKE_LOG"
}

@test "reset : volumes cjd-staging_* supprimés, redémarrage sur le commit en service, comptes recréés" {
  run "$repo/infra/deploy-staging.sh" reset
  [ "$status" -eq 0 ]
  [ "${lines[-1]}" = "RESET OK $OLD" ]
  grep -q 'down --remove-orphans' "$FAKE_LOG"
  grep -q 'volume rm cjd-staging_pgdata' "$FAKE_LOG"
  grep -q 'volume rm cjd-staging_media' "$FAKE_LOG"
  [ "$(grep -c 'volume rm' "$FAKE_LOG")" -eq 2 ]
  grep -q 'up -d --wait --wait-timeout' "$FAKE_LOG"
  grep -q 'api create-admin a@example.org' "$FAKE_LOG"
  grep -q 'api create-admin b@example.org' "$FAKE_LOG"
  grep -q "^STAGING_COMMIT=$OLD$" "$state"
  # arrêt avant suppression, suppression avant redémarrage
  down="$(grep -n 'down' "$FAKE_LOG" | head -1 | cut -d: -f1)"
  rm1="$(grep -n 'volume rm' "$FAKE_LOG" | head -1 | cut -d: -f1)"
  up="$(grep -n 'up -d --wait --wait-timeout' "$FAKE_LOG" | head -1 | cut -d: -f1)"
  [ "$down" -lt "$rm1" ]
  [ "$rm1" -lt "$up" ]
}

@test "reset sans version en service : code 2, aucun volume supprimé" {
  sed -i 's/^STAGING_COMMIT=.*/STAGING_COMMIT=/' "$state"
  run "$repo/infra/deploy-staging.sh" reset
  [ "$status" -eq 2 ]
  ! grep -q 'volume rm' "$FAKE_LOG"
}
