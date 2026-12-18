#!/usr/bin/env bash
# Usine logicielle (ADR-0010, lot 6) : l'humain ouvre une porte après relecture.
#   scripts/usine/valider.sh <spec> H1   après relecture de specs/<spec>/spec.md
#   scripts/usine/valider.sh <spec> H2   après relecture de specs/<spec>/plan.md (et tasks.md)
# Enregistre l'empreinte du fichier relu dans <git-common-dir>/usine-validations : le modifier ensuite referme la porte.
# À lancer dans ton propre terminal : refusé sans terminal interactif et depuis Claude Code.
set -euo pipefail

die() { echo "usine : $*" >&2; exit 1; }
spec=${1:-}
gate=${2:-}
[[ $spec =~ ^[0-9]{3}(\.[0-9]+)?-[a-z0-9-]+$ ]] || die "usage : valider.sh <spec> H1|H2"
case $gate in H1) file=spec.md ;; H2) file=plan.md ;; *) die "porte inconnue : $gate (H1 ou H2)" ;; esac
[[ -z ${CLAUDECODE:-} && -z ${CLAUDE_CODE_ENTRYPOINT:-} ]] || die "refusé depuis Claude Code : la validation est humaine"
[[ -t 0 && -t 1 ]] || die "terminal interactif requis"

ROOT=$(git rev-parse --show-toplevel)
COMMON=$(cd "$ROOT" && git rev-parse --path-format=absolute --git-common-dir)
WT_BASE="${USINE_WORKTREES:-$(dirname "$(dirname "$COMMON")")/cjd-worktrees}"
target="$WT_BASE/$spec/specs/$spec/$file"
[[ -f $target ]] || die "fichier introuvable : $target"
if [[ $gate == H2 ]]; then
  h1=$(awk -v s="$spec" '$1 == s && $2 == "H1" { h = $3 } END { print h }' "$COMMON/usine-validations" 2>/dev/null || true)
  [[ $h1 == "$(sha256sum "$WT_BASE/$spec/specs/$spec/spec.md" | cut -d' ' -f1)" ]] \
    || die "H1 n'est pas ouverte (spec.md non validé ou modifié depuis) : valider H1 d'abord"
fi

echo "Porte $gate de $spec : tu valides $target"
git -C "$WT_BASE/$spec" log -1 --format='Dernier commit : %h %s (%cr)' -- "specs/$spec/$file" || true
read -r -p "Retape le nom de la spec pour confirmer : " confirm < /dev/tty
[[ $confirm == "$spec" ]] || die "confirmation différente : rien n'est enregistré"

hash=$(sha256sum "$target" | cut -d' ' -f1)
printf '%s %s %s %s\n' "$spec" "$gate" "$hash" "$(date -u +%FT%TZ)" >> "$COMMON/usine-validations"
echo "Porte $gate ouverte pour $spec. Relance l'usine (/usine) pour la suite."
