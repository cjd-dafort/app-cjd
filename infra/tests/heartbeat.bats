#!/usr/bin/env bats
# SPEC 012, T044 : signal de vie externe (FR-019) — appelé seulement si le site répond 200.

setup() {
  repo="$(cd "$BATS_TEST_DIRNAME/../.." && pwd)"
  mkdir -p "$BATS_TEST_TMPDIR/bin"
  # Faux curl : la requête du site répond SITE_CODE ; tout autre appel (le signal) est noté.
  cat > "$BATS_TEST_TMPDIR/bin/curl" <<'FAKE'
#!/usr/bin/env bash
for arg in "$@"; do
  if [[ "$arg" == https://*/fr ]]; then printf '%s' "$SITE_CODE"; exit 0; fi
done
echo "${@: -1}" >> "$CALLS"
FAKE
  chmod +x "$BATS_TEST_TMPDIR/bin/curl"
  export PATH="$BATS_TEST_TMPDIR/bin:$PATH" CALLS="$BATS_TEST_TMPDIR/calls" DOMAINE=cjd.example.mr
  export EXTERNAL_HEARTBEAT_URL=https://hc.example/ping/abc HEARTBEAT_PROXY_IP=""
}

@test "site en 200 : signal envoyé" {
  SITE_CODE=200 run "$repo/infra/backup/heartbeat.sh"
  [ "$status" -eq 0 ]
  [ "$(cat "$CALLS")" = "https://hc.example/ping/abc" ]
}

@test "site en panne (503, 502, injoignable) : aucun signal" {
  for code in 503 502 000; do
    SITE_CODE=$code run "$repo/infra/backup/heartbeat.sh"
    [ "$status" -eq 0 ]
  done
  [ ! -e "$CALLS" ]
}

@test "sans EXTERNAL_HEARTBEAT_URL : rien" {
  EXTERNAL_HEARTBEAT_URL="" SITE_CODE=200 run "$repo/infra/backup/heartbeat.sh"
  [ "$status" -eq 0 ]
  [ ! -e "$CALLS" ]
}
