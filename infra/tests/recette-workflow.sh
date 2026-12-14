#!/usr/bin/env bash
# SPEC 024, T012 et T023 : les workflows de recette respectent les exigences, sans les exécuter (lecture du YAML).
# Nécessite python3 avec PyYAML (présent sur les runners GitHub).
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
exec python3 - "$root" <<'PYEOF'
import re, sys, yaml

root = sys.argv[1]
failures = 0

def check(ok, label):
    global failures
    print(("✓ " if ok else "✗ ") + label)
    failures += 0 if ok else 1

def load(name):
    with open(f"{root}/.github/workflows/{name}") as f:
        data = yaml.safe_load(f)
    data["on"] = data.pop(True, data.get("on"))   # YAML lit « on » comme le booléen True
    return data

wf = load("recette.yml")
trigger = wf["on"]
check(list(trigger) == ["workflow_run"], "déclencheur unique : workflow_run (ni pull_request, ni push direct) — US1-5")
run = trigger["workflow_run"]
check(run["workflows"] == ["CI"] and run["types"] == ["completed"] and run["branches"] == ["main"],
      "… sur la fin de « CI », branche main seulement")
gate = wf["jobs"]["gate"]
check("conclusion == 'success'" in gate["if"] and "event == 'push'" in gate["if"],
      "le premier job exige une CI verte sur un push (FR-002)")
decide = next(s for s in gate["steps"] if s.get("id") == "decide")["run"]
check(all(token in decide for token in ("docs/", "specs/", ".claude/", r"\.md$")),
      "filtre de fichiers : docs/, specs/, .claude/, *.md (FR-015)")
check("merge-base --is-ancestor" in decide, "le commit doit être sur main (FR-002)")
check(wf["concurrency"] == {"group": "recette", "cancel-in-progress": False},
      "un déploiement à la fois, sans annuler celui en cours (FR-003)")
check(wf["jobs"]["images"]["needs"] == "gate" and "gate" in wf["jobs"]["deploy"]["needs"]
      and "images" in wf["jobs"]["deploy"]["needs"],
      "déploiement après images, images après le contrôle (FR-002)")
text = open(f"{root}/.github/workflows/recette.yml").read()
tags = re.findall(r"tags:\s*\"[^\"]*:\$\{\{ env\.TAG \}\}\"", text)
check(len(tags) == 3 and re.search(r"TAG: sha-\$\{\{ needs\.gate\.outputs\.sha \}\}", text) is not None,
      "trois images, étiquetées sha-<commit> seulement (FR-005)")
check("infra/backup" not in text, "pas d'image de sauvegarde (FR-014)")
check(wf["jobs"]["deploy"]["environment"] == "recette", "secrets portés par l'environnement GitHub « recette »")
check(not re.search(r"tags:[^\n]*:\$\{\{ env\.VERSION", text), "aucune image publiée sous un numéro de version de production (FR-005)")

reset = load("recette-reset.yml")
check(list(reset["on"]) == ["workflow_dispatch"], "remise à zéro : lancement à la main seulement (FR-013)")
check(reset["concurrency"] == wf["concurrency"], "… dans la même file que les déploiements")
check(reset["jobs"]["reset"]["environment"] == "recette", "… avec les secrets de la recette")
check("reset" in reset["jobs"]["reset"]["steps"][0]["run"], "… et l'argument reset passé au script")

sys.exit(1 if failures else 0)
PYEOF
