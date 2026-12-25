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

wf = load("staging.yml")
trigger = wf["on"]
check(trigger == {"push": {"branches": ["main"]}}, "déclencheur unique : push sur main (jamais pull_request) — US1-5")
gate = wf["jobs"]["gate"]
decide = next(s for s in gate["steps"] if s.get("id") == "decide")["run"]

# FR-015 et FR-003 : le script de décision est rejoué dans un vrai dépôt Git, avec un faux « gh ».
import os, subprocess, tempfile
tmp = tempfile.mkdtemp()
def sh(cmd, cwd):
    return subprocess.run(["bash", "-ec", cmd], cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
repo = f"{tmp}/repo"; os.makedirs(repo); os.makedirs(f"{tmp}/bin")
with open(f"{tmp}/bin/gh", "w") as f:
    f.write('#!/usr/bin/env bash\necho "$FAKE_LAST"\n')
os.chmod(f"{tmp}/bin/gh", 0o755)
sh("git init -q && git config user.email t@t && git config user.name t", repo)
def commit(path):
    sh(f"mkdir -p $(dirname {path}); echo x >> {path}; git add -A; git commit -qm {path}", repo)
    return sh("git rev-parse HEAD", repo)
base = commit("api/a"); code = commit("web/b"); docs = commit("docs/c"); spec = commit("specs/d")
sh("git update-ref refs/remotes/origin/main HEAD", repo)
def decide_for(sha, last):
    out = f"{tmp}/out"; open(out, "w").close()
    env = dict(os.environ, SHA=sha, FAKE_LAST=last, GITHUB_OUTPUT=out, REPO="o/r", PATH=f"{tmp}/bin:" + os.environ["PATH"])
    subprocess.run(["bash", "-eo", "pipefail", "-c", decide], cwd=repo, env=env, check=True, capture_output=True)
    return "deploy=true" in open(out).read()
check(decide_for(code, base), "un commit de code est déployé")
check(not decide_for(docs, code), "documentation seule depuis la version en service : rien (FR-015)")
check(decide_for(docs, base), "une fusion de docs qui a évincé une fusion de code déploie quand même ce code (FR-003)")
check(decide_for(code, base), "un commit de code est déployé même si des commits plus récents suivent sur main")
check(not decide_for(base, code), "jamais de retour à un commit plus ancien que la version en service")
check(decide_for(spec, ""), "premier déploiement : toujours")
check(wf["jobs"]["images"]["needs"] == "gate" and "gate" in wf["jobs"]["deploy"]["needs"]
      and "images" in wf["jobs"]["deploy"]["needs"],
      "déploiement après images, images après le contrôle (FR-002)")
text = open(f"{root}/.github/workflows/staging.yml").read()
tags = re.findall(r"tags:\s*\"[^\"]*:\$\{\{ env\.TAG \}\}\"", text)
check(len(tags) == 3 and re.search(r"TAG: sha-\$\{\{ needs\.gate\.outputs\.sha \}\}", text) is not None,
      "trois images, étiquetées sha-<commit> seulement (FR-005)")
images = wf["jobs"]["images"]
part_of = {s["name"]: s.get("if") for s in images["steps"] if s.get("name", "").startswith("cjd-")}
check(images["strategy"]["matrix"] == {"part": ["api", "web"]}
      and part_of == {"cjd-api": "matrix.part == 'api'", "cjd-site": "matrix.part == 'web'",
                      "cjd-proxy": "matrix.part == 'web'"},
      "API et web construits en parallèle, chaque image une seule fois")
check(images["concurrency"] == {"group": "staging-images-${{ matrix.part }}", "cancel-in-progress": True},
      "une nouvelle fusion annule la construction dépassée, sans que les deux moitiés s'annulent entre elles")
ci = load("ci.yml")
check(ci["concurrency"]["cancel-in-progress"] == "${{ github.ref_type != 'tag' }}",
      "CI : une nouvelle fusion annule l'exécution dépassée, jamais celle d'une mise en production")
check("infra/backup" not in text, "pas d'image de sauvegarde (FR-014)")
check(wf["jobs"]["deploy"]["environment"] == "staging", "secrets portés par l'environnement GitHub « recette »")
check(not re.search(r"tags:[^\n]*:\$\{\{ env\.VERSION", text), "aucune image publiée sous un numéro de version de production (FR-005)")

queue = {"group": "staging", "cancel-in-progress": False}
check("concurrency" not in wf and wf["jobs"]["deploy"]["concurrency"] == queue,
      "un déploiement à la fois ; la file ne porte que sur le job de déploiement (FR-003)")
check("failure()" in wf["jobs"]["alert"]["if"], "alerte si la construction d'image ou la connexion échoue (FR-004, SC-005)")
reset = load("staging-reset.yml")
check(list(reset["on"]) == ["workflow_dispatch"], "remise à zéro : lancement à la main seulement (FR-013)")
check(reset["jobs"]["reset"]["concurrency"] == queue, "… dans la même file que les déploiements")
check(reset["jobs"]["reset"]["environment"] == "staging", "… avec les secrets de la recette")
check("reset" in reset["jobs"]["reset"]["steps"][0]["run"], "… et l'argument reset passé au script")

sys.exit(1 if failures else 0)
PYEOF
