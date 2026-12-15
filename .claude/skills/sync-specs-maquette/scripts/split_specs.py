#!/usr/bin/env python3
"""Découpe la spec fonctionnelle (Markdown) en entrées Spec Kit pour les specs enfants NNN.x.

Usage : split_specs.py <spec.md> <repo> [--force]
Crée docs/specs-input/<branche>/spec-input.md et plan-input.md pour chaque « SPEC NNN.x ».
Un dossier existant n'est pas réécrit sans --force (il a pu être retouché à la main).
"""
import os, re, sys, glob

src, repo = sys.argv[1], sys.argv[2]
force = '--force' in sys.argv
text = open(src, encoding='utf-8').read()
base = os.path.join(repo, 'docs/specs-input')
created, skipped = [], []

for part in re.split(r'(?m)^(?=#{2,3} SPEC )', text):
    m = re.match(r'#{2,3} SPEC (\d{3})\.(\d+) — (.*)', part)
    if not m:
        continue
    parent = m.group(1)
    section = re.split(r'(?m)^## (?!SPEC)', part)[0]
    branch = re.search(r'\*\*Branche\*\* `([^`]+)`', section)
    if not branch:
        print(f'! SPEC {parent}.{m.group(2)} sans branche, ignorée', file=sys.stderr)
        continue
    branch = branch.group(1)
    target = os.path.join(base, branch)
    if os.path.exists(target) and not force:
        skipped.append(branch)
        continue
    pieces = re.split(r'(?m)^### Contexte technique.*\n', section)
    spec = re.sub(r'^## SPEC', '### SPEC', pieces[0].rstrip()) + '\n'
    tech = pieces[1].strip() if len(pieces) > 1 else '[À CONFIRMER]'
    parents = sorted(glob.glob(os.path.join(repo, 'specs', parent + '-*')))
    parent_dir = os.path.basename(parents[0]) if parents else f'{parent}-[À CONFIRMER]'
    plan = f"""## Contexte technique propre à la spec

{tech}

## Rappels pour /speckit-plan

- Spec parente : relire `specs/{parent_dir}/` (plan, data-model, contracts) et **étendre** son code ; ne rien dupliquer. Vérifier d'abord ce qui existe déjà dans `api/` et `web/` (une partie a pu être livrée avec la spec parente).
- Langue du code en anglais (ADR-0008) : les chemins REST, routes et noms écrits en français ci-dessus sont à traduire selon `docs/glossary.md` et les conventions déjà en place dans le module parent.
- Planches : lire les planches citées dans l'artifact de maquette (source primaire) ; mobile 390 px et desktop 1440 px livrés ensemble ; FR/AR et RTL.
- Tests : un test par scénario d'acceptation ; 401/403 sur toute nouvelle route admin ; Playwright mobile ET desktop.
"""
    os.makedirs(target, exist_ok=True)
    open(os.path.join(target, 'spec-input.md'), 'w', encoding='utf-8').write(spec)
    open(os.path.join(target, 'plan-input.md'), 'w', encoding='utf-8').write(plan)
    created.append(branch)

print('Créées :', ', '.join(created) or 'aucune')
print('Déjà présentes (non touchées) :', ', '.join(skipped) or 'aucune')
