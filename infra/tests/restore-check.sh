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

# Contenus publiés vus par le public (FR et AR sont dans les mêmes réponses bilingues).
for endpoint in settings hero findings actions news about; do
  curl -fsSk "https://localhost/api/public/$endpoint" | jq -S . > "$dir/$endpoint.$suffix.json"
done
# Tout le volume media, dossier private/ compris (originaux des photos, futurs justificatifs).
stack exec -T api sh -c 'cd /data/media && find . -type f -exec sha256sum {} + | sort -k 2' > "$dir/media.$suffix.txt"

if [[ "$mode" == snapshot ]]; then
  [[ -s "$dir/media.before.txt" ]] || { echo "✗ volume media vide : charger la démonstration d'abord"; exit 1; }
  grep -q ' ./private/' "$dir/media.before.txt" || { echo "✗ aucun fichier dans private/"; exit 1; }
  echo "Référence prise : $(wc -l < "$dir/media.before.txt") fichiers de médias."
  exit 0
fi

failures=0
check() { if "${@:2}"; then echo "✓ $1"; else echo "✗ $1"; failures=$((failures + 1)); fi; }
same() { cmp -s "$dir/$1.before.$2" "$dir/$1.after.$2"; }
for endpoint in settings hero findings actions news about; do check "contenu public « $endpoint » identique" same "$endpoint" json; done
check "médias identiques, private/ compris ($(wc -l < "$dir/media.before.txt") fichiers)" same media txt
for page in fr ar; do
  check "/$page répond 200" test "$(curl -sk -o /dev/null -w '%{http_code}' "https://localhost/$page")" = 200
done
first_private="$(grep -m1 ' ./private/' "$dir/media.before.txt" | awk '{ print $2 }' | sed 's|^\./||')"
check "/media/private/… reste invisible (404)" test "$(curl -sk -o /dev/null -w '%{http_code}' "https://localhost/media/$first_private")" = 404

echo "– boîte aux lettres : contrôle manuel en production (la pile de test utilise Mailpit, pas Stalwart)."
echo "– justificatifs (ADMIN, TREASURER : 200 ; EDITOR : 403 ; anonyme : 401) : contrôle activé avec la SPEC 013 ;"
echo "  d'ici là, SC-003 est vérifié par l'empreinte de chaque fichier de private/ (ci-dessus)."

if [[ -n "${RESTORE_STARTED:-}" ]]; then
  elapsed=$(($(date +%s) - RESTORE_STARTED))
  check "restauration en moins de 30 min (${elapsed} s)" test "$elapsed" -lt 1800
fi
exit $((failures > 0))
