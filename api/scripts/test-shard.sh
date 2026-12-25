#!/usr/bin/env bash
# SPEC 028 : répartit les classes de test de l'API en <n> lots de poids voisin, un lot par job de CI.
# Usage (depuis api/) : ./mvnw -B verify -Dsurefire.includesFile="$(scripts/test-shard.sh <i> <n>)"
#         scripts/test-shard.sh --check <n>   # chaque classe est dans un lot et un seul
set -euo pipefail
export LC_ALL=C
cd "$(dirname "$0")/.."

# Mêmes motifs de noms que Surefire : aucune classe ne peut être oubliée.
classes() {
  find src/test/java -name '*.java' \( -name 'Test*.java' -o -name '*Test.java' -o -name '*Tests.java' -o -name '*TestCase.java' \) | sort
}

# Poids = nombre de tests. DemoDataTests démarre l'application à chaque test : il pèse bien plus que ses 6 méthodes.
weight() {
  case "$1" in
    */DemoDataTests.java) echo 60 ;;
    *) echo $((1 + $(grep -cE '^\s*@(Test|ParameterizedTest|RepeatedTest)\b' "$1" || true))) ;;
  esac
}

# Sortie : « <lot> <motif> ». La classe la plus lourde va toujours dans le lot le plus léger.
assign() {
  classes | while read -r file; do echo "$(weight "$file") ${file#src/test/java/}"; done |
    sort -k1,1nr -k2,2 |
    awk -v n="$1" '{ best = 1; for (i = 2; i <= n; i++) if (load[i] + 0 < load[best] + 0) best = i; load[best] += $1; print best, $2 }'
}

if [[ "${1:-}" == --check ]]; then
  count="${2:?nombre de lots attendu}"
  all="$(classes | sed 's|^src/test/java/||')"
  sharded="$(assign "$count" | awk '{ print $2 }' | sort)"
  [[ "$all" == "$sharded" ]] || { echo "Lots incomplets ou en double" >&2; exit 1; }
  assign "$count" | awk '{ c[$1]++ } END { for (i in c) print "lot " i " : " c[i] " classes" }' | sort
  exit 0
fi

index="${1:?numéro du lot attendu}"
count="${2:?nombre de lots attendu}"
((index >= 1 && index <= count)) || { echo "Lot $index hors de 1..$count" >&2; exit 1; }
mkdir -p target
out="$PWD/target/test-shard-$index-of-$count.txt"
assign "$count" | awk -v i="$index" '$1 == i { print $2 }' > "$out"
[[ -s "$out" ]] || { echo "Lot $index vide" >&2; exit 1; }
echo "$out"
