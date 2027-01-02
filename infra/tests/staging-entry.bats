#!/usr/bin/env bats
# SPEC 024 : infra/staging-entry.sh (point d'entrée SSH de la recette : synchronisation et aiguillage).

NEW=2222222222222222222222222222222222222222
FILES=(deploy-staging.sh compose.staging.yml Caddyfile.staging routes.caddy snippets.caddy .env.staging.example import-staging.sh)

setup() {
  repo="$(cd "$BATS_TEST_DIRNAME/../.." && pwd)"
  work="$BATS_TEST_TMPDIR"
  export CJD_STAGING_ROOT="$work/root"
  mkdir -p "$work/src"
  for f in "${FILES[@]}"; do echo "contenu de $f" > "$work/src/$f"; done
  entry="$repo/infra/staging-entry.sh"
}

@test "commande inconnue, vide ou mal formée : refusée, rien écrit" {
  for bad in "" "bash" "sync;id" "reset2" "${NEW:0:39}" "${NEW}0" "$NEW;reboot" "\$(id)"; do
    SSH_ORIGINAL_COMMAND="$bad" run "$entry" < /dev/null
    [ "$status" -eq 1 ]
  done
  [ ! -e "$CJD_STAGING_ROOT" ]
}

@test "sync : copie la liste blanche et conserve .env.staging et .deploy-staging" {
  mkdir -p "$CJD_STAGING_ROOT/infra/.deploy-staging"
  echo secret > "$CJD_STAGING_ROOT/infra/.env.staging"
  echo etat > "$CJD_STAGING_ROOT/infra/.deploy-staging/version.env"
  tar -C "$work/src" -cf - "${FILES[@]}" > "$work/in.tar"
  SSH_ORIGINAL_COMMAND=sync run "$entry" < "$work/in.tar"
  [ "$status" -eq 0 ]
  [[ "$output" == *"SYNC OK 7"* ]]
  for f in "${FILES[@]}"; do [ -f "$CJD_STAGING_ROOT/infra/$f" ]; done
  [ -x "$CJD_STAGING_ROOT/infra/deploy-staging.sh" ]
  [ -x "$CJD_STAGING_ROOT/infra/import-staging.sh" ]
  [ "$(cat "$CJD_STAGING_ROOT/infra/.env.staging")" = secret ]
  [ "$(cat "$CJD_STAGING_ROOT/infra/.deploy-staging/version.env")" = etat ]
}

@test "sync : un fichier hors liste est refusé, rien n'est copié" {
  echo x > "$work/src/evil.sh"
  tar -C "$work/src" -cf - deploy-staging.sh evil.sh > "$work/in.tar"
  SSH_ORIGINAL_COMMAND=sync run "$entry" < "$work/in.tar"
  [ "$status" -eq 1 ]
  [ ! -e "$CJD_STAGING_ROOT/infra/deploy-staging.sh" ]
}

@test "sync : chemin avec .. ou absolu refusé" {
  tar -C "$work/src" -cf "$work/in.tar" --transform 's,^,../,' deploy-staging.sh
  SSH_ORIGINAL_COMMAND=sync run "$entry" < "$work/in.tar"
  [ "$status" -eq 1 ]
  tar -C "$work/src" -cf "$work/in.tar" --transform "s,^,$work/," deploy-staging.sh 2>/dev/null
  SSH_ORIGINAL_COMMAND=sync run "$entry" < "$work/in.tar"
  [ "$status" -eq 1 ]
}

@test "sync : un lien symbolique du nom autorisé est refusé" {
  ln -s /etc/passwd "$work/src/routes.caddy.lnk"
  rm "$work/src/routes.caddy" && ln -s /etc/passwd "$work/src/routes.caddy"
  tar -C "$work/src" -cf - routes.caddy > "$work/in.tar"
  SSH_ORIGINAL_COMMAND=sync run "$entry" < "$work/in.tar"
  [ "$status" -eq 1 ]
}

@test "sync : archive vide ou illisible refusée" {
  SSH_ORIGINAL_COMMAND=sync run "$entry" < /dev/null
  [ "$status" -eq 1 ]
  echo "pas une archive" | SSH_ORIGINAL_COMMAND=sync run "$entry"
  [ "$status" -eq 1 ]
}

@test "commit : aiguillé vers deploy-staging.sh --from-ssh avec la commande reçue" {
  mkdir -p "$CJD_STAGING_ROOT/infra"
  printf '#!/usr/bin/env bash\necho "appel $1 [$SSH_ORIGINAL_COMMAND]"\n' > "$CJD_STAGING_ROOT/infra/deploy-staging.sh"
  chmod +x "$CJD_STAGING_ROOT/infra/deploy-staging.sh"
  SSH_ORIGINAL_COMMAND="$NEW" run "$entry" < /dev/null
  [ "$status" -eq 0 ]
  [ "$output" = "appel --from-ssh [$NEW]" ]
}

@test "import : la clé de la CI ne peut pas lancer le chargement des données réelles (SPEC 038)" {
  mkdir -p "$CJD_STAGING_ROOT/infra"
  printf '#!/usr/bin/env bash\ntouch "%s/lance"\n' "$work" > "$CJD_STAGING_ROOT/infra/import-staging.sh"
  chmod +x "$CJD_STAGING_ROOT/infra/import-staging.sh"
  for bad in "import" "import-staging.sh" "import-staging.sh /tmp --apply"; do
    SSH_ORIGINAL_COMMAND="$bad" run "$entry" < /dev/null
    [ "$status" -eq 1 ]
  done
  [ ! -e "$work/lance" ]
}

@test "commit demandé avant toute synchronisation : refus explicite" {
  SSH_ORIGINAL_COMMAND="$NEW" run "$entry" < /dev/null
  [ "$status" -eq 1 ]
  [[ "$output" == *"synchronisation"* ]]
}
