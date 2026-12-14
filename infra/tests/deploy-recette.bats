#!/usr/bin/env bats
# SPEC 024, T011 et T021 : infra/deploy-recette.sh sans Docker (un faux « docker » dans le PATH note ses appels).

OLD=1111111111111111111111111111111111111111
NEW=2222222222222222222222222222222222222222

setup() {
  repo="$(cd "$BATS_TEST_DIRNAME/../.." && pwd)"
  work="$BATS_TEST_TMPDIR"
  mkdir -p "$work/bin"
  cat > "$work/bin/docker" <<'EOF'
#!/usr/bin/env bash
# Faux docker : note l'appel (avec le RECETTE_COMMIT vu), échoue si FAKE_FAIL correspond à l'appel.
echo "RECETTE_COMMIT=${RECETTE_COMMIT:-} $*" >> "$FAKE_LOG"
if [[ -n "${FAKE_FAIL:-}" && "$*" == *"$FAKE_FAIL"* ]]; then exit 1; fi
exit 0
EOF
  chmod +x "$work/bin/docker"
  printf 'DOMAINE=localhost\nRECETTE_COMMIT=%s   # en service\nRECETTE_PREVIOUS=\nDB_PASSWORD=secret\nRECETTE_ADMIN_EMAILS="a@example.org b@example.org"\n' "$OLD" > "$work/env"
  export PATH="$work/bin:$PATH" FAKE_LOG="$work/docker.log" CJD_RECETTE_ENV_FILE="$work/env" CJD_RECETTE_DEPLOY_DIR="$work/deploy"
  export ALERT_WEBHOOK_URL=""
  : > "$FAKE_LOG"
}

fake_curl() {
  printf '#!/usr/bin/env bash\necho "$*" >> "$FAKE_LOG.curl"\n' > "$work/bin/curl"
  chmod +x "$work/bin/curl"
}

@test "argument mal formé : code 1, rien touché" {
  for bad in "" "reset2" "abc" "${NEW:0:39}" "${NEW}0" "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" "${NEW:0:39}g" "$NEW;reboot" "../$NEW" "\$(id)"; do
    run "$repo/infra/deploy-recette.sh" "$bad"
    [ "$status" -eq 1 ]
  done
  [ ! -s "$FAKE_LOG" ]
  grep -q "^RECETTE_COMMIT=$OLD " "$work/env"
}

@test "--from-ssh lit SSH_ORIGINAL_COMMAND et le valide" {
  SSH_ORIGINAL_COMMAND="$NEW; reboot" run "$repo/infra/deploy-recette.sh" --from-ssh
  [ "$status" -eq 1 ]
  [ ! -s "$FAKE_LOG" ]

  SSH_ORIGINAL_COMMAND="$NEW" run "$repo/infra/deploy-recette.sh" --from-ssh
  [ "$status" -eq 0 ]
  [[ "${lines[-1]}" =~ ^"DEPLOY OK $NEW en " ]]
}

@test "succès : migration avec le nouveau commit avant la bascule ; l'ancien devient RECETTE_PREVIOUS" {
  run "$repo/infra/deploy-recette.sh" "$NEW"
  [ "$status" -eq 0 ]
  [[ "${lines[-1]}" =~ ^"DEPLOY OK $NEW en "[0-9]+" s"$ ]]
  grep -q "^RECETTE_COMMIT=$NEW .*pull" "$FAKE_LOG"
  grep -q "^RECETTE_COMMIT=$NEW .*run --rm --no-deps api migrate" "$FAKE_LOG"
  migrate_line="$(grep -n 'api migrate' "$FAKE_LOG" | cut -d: -f1)"
  up_line="$(grep -n 'up -d --wait --wait-timeout' "$FAKE_LOG" | head -1 | cut -d: -f1)"
  [ "$migrate_line" -lt "$up_line" ]
  grep -q "^RECETTE_COMMIT=$NEW" "$work/env"
  grep -q "^RECETTE_PREVIOUS=$OLD$" "$work/env"
  grep -q '^DB_PASSWORD=secret$' "$work/env"
  # base déjà présente : aucun compte recréé
  [ "$(grep -c 'create-admin' "$FAKE_LOG")" -eq 0 ]
}

@test "premier démarrage (aucun déploiement réussi) : un compte créé par adresse de RECETTE_ADMIN_EMAILS" {
  sed -i 's/^RECETTE_COMMIT=.*/RECETTE_COMMIT=/' "$work/env"
  run "$repo/infra/deploy-recette.sh" "$NEW"
  [ "$status" -eq 0 ]
  grep -q 'run --rm --no-deps api create-admin a@example.org' "$FAKE_LOG"
  grep -q 'run --rm --no-deps api create-admin b@example.org' "$FAKE_LOG"
}

@test "migration en échec : code 2, commit inchangé, pas de bascule, alerte" {
  fake_curl
  ALERT_WEBHOOK_URL=https://kuma.example/push/x FAKE_FAIL="api migrate" run "$repo/infra/deploy-recette.sh" "$NEW"
  [ "$status" -eq 2 ]
  [ "${lines[-1]}" = "DEPLOY FAILED $NEW à l'étape migration, version en service : $OLD" ]
  grep -q "^RECETTE_COMMIT=$OLD " "$work/env"
  [ "$(grep -c 'up -d --wait --wait-timeout' "$FAKE_LOG")" -eq 0 ]
  grep -q 'kuma.example/push/x' "$FAKE_LOG.curl"
}

@test "démarrage en échec : retour au dernier commit sain sans toucher à la base, code 2, alerte" {
  fake_curl
  # « up --wait-timeout » échoue tant que le fichier d'environnement désigne le nouveau commit ; le retour réussit
  cat > "$work/bin/docker" <<'EOF'
#!/usr/bin/env bash
echo "RECETTE_COMMIT=${RECETTE_COMMIT:-} $*" >> "$FAKE_LOG"
if [[ "$*" == *"--wait-timeout"* ]] && grep -q '^RECETTE_COMMIT=2222222222222222222222222222222222222222' "$CJD_RECETTE_ENV_FILE"; then exit 1; fi
exit 0
EOF
  ALERT_WEBHOOK_URL=https://kuma.example/push/x run "$repo/infra/deploy-recette.sh" "$NEW"
  [ "$status" -eq 2 ]
  [ "${lines[-1]}" = "DEPLOY FAILED $NEW à l'étape démarrage, version en service : $OLD" ]
  grep -q "^RECETTE_COMMIT=$OLD" "$work/env"
  # la base n'est ni restaurée ni vidée (FR-004)
  ! grep -q 'volume rm\|down' "$FAKE_LOG"
  grep -q 'kuma.example/push/x' "$FAKE_LOG.curl"
}

@test "premier déploiement en échec : RECETTE_COMMIT reste vide, les comptes seront créés au suivant" {
  sed -i 's/^RECETTE_COMMIT=.*/RECETTE_COMMIT=/' "$work/env"
  FAKE_FAIL="--wait-timeout" run "$repo/infra/deploy-recette.sh" "$NEW"
  [ "$status" -eq 2 ]
  grep -q '^RECETTE_COMMIT=$' "$work/env"
  [ "$(grep -c 'create-admin' "$FAKE_LOG")" -eq 0 ]
}

@test "verrou déjà pris : code 2, rien touché" {
  mkdir -p "$work/deploy"
  exec 8>"$work/deploy/lock"
  flock -n 8
  run "$repo/infra/deploy-recette.sh" "$NEW"
  [ "$status" -eq 2 ]
  [[ "${lines[-1]}" =~ "verrou" ]]
  [ ! -s "$FAKE_LOG" ]
  grep -q "^RECETTE_COMMIT=$OLD " "$work/env"
}

@test "FR-012 : toute commande Compose vise le seul projet cjd-recette ; aucun autre appel à Docker" {
  run "$repo/infra/deploy-recette.sh" "$NEW"
  [ "$status" -eq 0 ]
  while read -r line; do
    cmd="${line#RECETTE_COMMIT=* }"
    case "$cmd" in
      "compose -p cjd-recette -f "*"/infra/compose.recette.yml --env-file $work/env "*) ;;
      *) echo "appel hors périmètre : $cmd"; return 1 ;;
    esac
  done < "$FAKE_LOG"
}

@test "reset : volumes cjd-recette_* supprimés, redémarrage sur le commit en service, comptes recréés" {
  run "$repo/infra/deploy-recette.sh" reset
  [ "$status" -eq 0 ]
  [ "${lines[-1]}" = "RESET OK $OLD" ]
  grep -q 'down --remove-orphans' "$FAKE_LOG"
  grep -q 'volume rm cjd-recette_pgdata' "$FAKE_LOG"
  grep -q 'volume rm cjd-recette_media' "$FAKE_LOG"
  [ "$(grep -c 'volume rm' "$FAKE_LOG")" -eq 2 ]
  grep -q 'up -d --wait --wait-timeout' "$FAKE_LOG"
  grep -q 'api create-admin a@example.org' "$FAKE_LOG"
  grep -q 'api create-admin b@example.org' "$FAKE_LOG"
  grep -q "^RECETTE_COMMIT=$OLD " "$work/env"
  # arrêt avant suppression, suppression avant redémarrage
  down="$(grep -n 'down' "$FAKE_LOG" | head -1 | cut -d: -f1)"
  rm1="$(grep -n 'volume rm' "$FAKE_LOG" | head -1 | cut -d: -f1)"
  up="$(grep -n 'up -d --wait --wait-timeout' "$FAKE_LOG" | head -1 | cut -d: -f1)"
  [ "$down" -lt "$rm1" ]
  [ "$rm1" -lt "$up" ]
}

@test "reset sans version en service : code 2, aucun volume supprimé" {
  sed -i 's/^RECETTE_COMMIT=.*/RECETTE_COMMIT=/' "$work/env"
  run "$repo/infra/deploy-recette.sh" reset
  [ "$status" -eq 2 ]
  ! grep -q 'volume rm' "$FAKE_LOG"
}
