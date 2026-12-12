#!/usr/bin/env bash
# SPEC 012, SC-003 et US2-1 à US2-3 : contrôles d'une restauration sur la pile de test.
#   restore-check.sh snapshot <dossier>   avant la sauvegarde : empreintes de référence
#   restore-check.sh verify <dossier>     après la restauration : tout doit être identique
# RESTORE_STARTED (secondes epoch, posé par le workflow au début du sinistre) : la durée doit rester sous 30 min.
# shellcheck disable=SC2329 # fonctions appelées indirectement (check)
set -euo pipefail
# shellcheck source=infra/tests/test-stack.sh
source "$(dirname "${BASH_SOURCE[0]}")/test-stack.sh"

mode="${1:-}" dir="${2:-}"
[[ -n "$dir" ]] || { echo "Usage : restore-check.sh snapshot|verify <dossier>" >&2; exit 1; }
mkdir -p "$dir"
suffix=$([[ "$mode" == snapshot ]] && echo before || echo after)
sql() { stack exec -T db psql -U cjd -d cjd -tAc "$1"; }

# Contenus publiés vus par le public, en français et en arabe (paramètre lang obligatoire).
endpoints=(settings hero findings actions news about)
for endpoint in "${endpoints[@]}"; do
  for lang in fr ar; do
    curl -fsSk "https://localhost/api/public/$endpoint?lang=$lang" | jq -S . > "$dir/$endpoint-$lang.$suffix.json"
  done
done
# Tout le volume media, dossier private/ compris (originaux des photos, futurs justificatifs).
stack exec -T api sh -c 'cd /data/media && find . -type f -exec sha256sum {} + | sort -k 2' > "$dir/media.$suffix.txt"

if [[ "$mode" == snapshot ]]; then
  [[ -s "$dir/media.before.txt" ]] || { echo "✗ volume media vide : charger la démonstration d'abord"; exit 1; }
  grep -q ' ./private/' "$dir/media.before.txt" || { echo "✗ aucun fichier dans private/"; exit 1; }
  [[ "$(sql 'select count(*) from cash_receipt where transaction_id is not null')" -gt 0 ]] \
    || { echo "✗ aucun justificatif de caisse (données de démonstration)"; exit 1; }
  echo "Référence prise : $(wc -l < "$dir/media.before.txt") fichiers de médias."
  exit 0
fi

failures=0
check() { if "${@:2}"; then echo "✓ $1"; else echo "✗ $1"; failures=$((failures + 1)); fi; }
same() { cmp -s "$dir/$1.before.$2" "$dir/$1.after.$2"; }
for endpoint in "${endpoints[@]}"; do
  for lang in fr ar; do check "contenu public « $endpoint » ($lang) identique" same "$endpoint-$lang" json; done
done
check "médias identiques, private/ compris ($(wc -l < "$dir/media.before.txt") fichiers)" same media txt
for page in fr ar; do
  check "/$page répond 200" test "$(curl -sk -o /dev/null -w '%{http_code}' "https://localhost/$page")" = 200
done
first_private="$(grep -m1 ' ./private/' "$dir/media.before.txt" | awk '{ print $2 }' | sed 's|^\./||')"
check "/media/private/… reste invisible (404)" test "$(curl -sk -o /dev/null -w '%{http_code}' "https://localhost/media/$first_private")" = 404

echo "– boîte aux lettres : contrôle manuel en production (la pile de test utilise Mailpit, pas Stalwart)."
# Fichiers privés utilisables (SPEC 013, SPEC 003) : un compte par rôle, puis justificatif lu et photo recadrée.
for account in TREASURER:tresorerie.restauration@exemple.test EDITOR:edition.restauration@exemple.test; do
  sql "insert into users (id, email, name, role, status, created_at, updated_at) values (gen_random_uuid(),
       '${account#*:}', 'Contrôle restauration', '${account%%:*}', 'ACTIVE', now(), now())
       on conflict (email) do nothing" >/dev/null
done
read -r receipt receipt_key <<<"$(sql "select id || ' ' || storage_key from cash_receipt
                                     where transaction_id is not null order by uploaded_at limit 1")"
receipt_hash="$(awk -v f="./${receipt_key:-?}" '$2 == f { print $1 }' "$dir/media.before.txt")"
photo="$(sql "select id from media where type_mime in ('image/jpeg', 'image/png', 'image/webp')
              and original_key is not null order by created_at limit 1")"
if [[ -n "$receipt" && -n "$receipt_hash" && -n "$photo" ]]; then
  if NODE_TLS_REJECT_UNAUTHORIZED=0 node "$(dirname "${BASH_SOURCE[0]}")/restore-access.mjs" \
    "$receipt" "$receipt_hash" "$photo"; then
    echo "✓ justificatif et photo restaurés utilisables"
  else
    echo "✗ justificatif ou photo restaurés inutilisables"; failures=$((failures + 1))
  fi
else
  echo "✗ justificatif (ou son empreinte de référence) ou photo absents après restauration"; failures=$((failures + 1))
fi

if [[ -n "${RESTORE_STARTED:-}" ]]; then
  elapsed=$(($(date +%s) - RESTORE_STARTED))
  check "restauration en moins de 30 min (${elapsed} s)" test "$elapsed" -lt 1800
fi
exit $((failures > 0))
