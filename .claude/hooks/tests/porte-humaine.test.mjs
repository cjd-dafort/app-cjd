import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { repo, write, edit } from './helpers.mjs';
import { sha256 } from '../regles/validations.mjs';

const SPEC = '026-exemple';
const S = `specs/${SPEC}`;
const BASH_HOOK = fileURLToPath(new URL('../garde-bash.mjs', import.meta.url));

/** Ce que fait scripts/usine/valider.sh : empreinte du fichier relu dans le registre hors worktree. */
const validate = (root, gate, file = gate === 'H1' ? 'spec.md' : 'plan.md') =>
  appendFileSync(join(root, '.git', 'usine-validations'), `${SPEC} ${gate} ${sha256(join(root, S, file))} 2026-12-15T10:00:00Z\n`);

/** Worktree d'usine : branche de la spec, commit initial, .usine/env. */
function usineRepo(files) {
  const root = repo({ ...files, 'README.md': 'x' }, ['README.md']);
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'init'], { cwd: root });
  execFileSync('git', ['checkout', '-q', '-b', SPEC], { cwd: root });
  mkdirSync(join(root, '.usine'));
  writeFileSync(join(root, '.usine', 'env'), `export USINE_SLOT=1\nexport USINE_SPEC=${SPEC}\n`);
  return root;
}

const bash = (root, command) => {
  const r = spawnSync(process.execPath, [BASH_HOOK], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
    encoding: 'utf8',
  });
  return { code: r.status, stderr: r.stderr };
};

test('H1 : plan.md refusé tant que spec.md n\'est pas validé', () => {
  const root = repo({ [`${S}/spec.md`]: '# Spec\n' });
  const r = write(root, `${S}/plan.md`, '# Plan\n');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /porte H1/);
  assert.equal(write(root, `${S}/tasks.md`, '- [ ] T1\n').code, 2);
});

test('H1 : spec.md et checklists/ restent modifiables avant validation', () => {
  const root = repo({ [`${S}/spec.md`]: '# Spec\n' });
  assert.equal(write(root, `${S}/spec.md`, '# Spec v2\n').code, 0);
  assert.equal(write(root, `${S}/checklists/requirements.md`, '- [x] ok\n').code, 0);
});

test('H1 : plan.md accepté une fois spec.md validé au registre', () => {
  const root = repo({ [`${S}/spec.md`]: '# Spec\n' });
  validate(root, 'H1');
  assert.equal(write(root, `${S}/plan.md`, '# Plan\n').code, 0);
});

test('H1 : une ligne « Validé: » dans le fichier ne suffit plus', () => {
  const root = repo({ [`${S}/spec.md`]: 'Validé: 2026-12-15\n# Spec\n' });
  assert.equal(write(root, `${S}/plan.md`, '# Plan\n').code, 2);
});

test('H1 : spec.md modifié après validation referme la porte', () => {
  const root = repo({ [`${S}/spec.md`]: '# Spec\n' });
  validate(root, 'H1');
  writeFileSync(join(root, S, 'spec.md'), '# Spec réécrite par la session\n');
  assert.equal(write(root, `${S}/plan.md`, '# Plan\n').code, 2);
});

test('registre : écriture refusée par les outils d\'édition', () => {
  const root = repo({});
  const r = write(root, '.git/usine-validations', `${SPEC} H1 x y\n`);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /registre/);
});

test('H2 : code refusé tant que plan.md n\'est pas validé', () => {
  const root = usineRepo({ [`${S}/spec.md`]: '# Spec\n', [`${S}/plan.md`]: '# Plan\n' });
  validate(root, 'H1');
  const r = write(root, 'api/src/main/java/A.java', 'class A {}');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /porte H2/);
});

test('H2 : code accepté avec H1 et H2 validées, refusé si plan.md change ensuite', () => {
  const root = usineRepo({ [`${S}/spec.md`]: '# Spec\n', [`${S}/plan.md`]: '# Plan\n' });
  validate(root, 'H1');
  validate(root, 'H2');
  assert.equal(write(root, 'web/a.ts', 'export {}').code, 0);
  writeFileSync(join(root, S, 'plan.md'), '# Plan modifié\n');
  assert.equal(write(root, 'web/a.ts', 'export {}').code, 2);
});

test('H2 : la spec vient de .usine/env, un changement de branche ne contourne pas la porte', () => {
  const root = usineRepo({ [`${S}/spec.md`]: '# Spec\n', [`${S}/plan.md`]: '# Plan\n' });
  validate(root, 'H1');
  validate(root, 'H2');
  execFileSync('git', ['checkout', '-q', '-b', 'tmp'], { cwd: root });
  const r = write(root, 'web/a.ts', 'export {}');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /branche tmp/);
});

test('outillage : hooks et scripts d\'usine intouchables depuis un worktree d\'usine', () => {
  const root = usineRepo({ [`${S}/spec.md`]: '# Spec\n' });
  assert.equal(write(root, '.claude/hooks/regles/porte-humaine.mjs', 'export default {}').code, 2);
  assert.equal(write(root, 'scripts/usine/valider.sh', 'true').code, 2);
  assert.equal(write(root, '.claude/settings.json', '{}').code, 2);
});

test('hors usine : code libre sur une branche qui n\'est pas une spec', () => {
  const root = repo({ [`${S}/plan.md`]: '# Plan\n' });
  assert.equal(write(root, 'web/a.ts', 'export {}').code, 0);
});

test('specs livrées avant les portes : non soumises', () => {
  const root = repo({ 'specs/025-donnees-demo-flyway/spec.md': '# Spec\n' });
  assert.equal(write(root, 'specs/025-donnees-demo-flyway/plan.md', '# Plan\n').code, 0);
});

test('édition partielle (Edit) soumise aux mêmes portes', () => {
  const root = repo({ [`${S}/spec.md`]: '# Spec\n', [`${S}/plan.md`]: '# Plan\n' });
  assert.equal(edit(root, `${S}/plan.md`, '# Plan', '# Plan v2').code, 2);
});

test('Bash : registre et valider.sh refusés partout', () => {
  const root = repo({});
  assert.equal(bash(root, 'echo "026-exemple H1 x y" >> .git/usine-validations').code, 2);
  assert.equal(bash(root, 'scripts/usine/valider.sh 026-exemple H1').code, 2);
});

test('Bash : écriture dans api/ refusée porte H2 fermée, lecture et build autorisés', () => {
  const root = usineRepo({ [`${S}/spec.md`]: '# Spec\n', [`${S}/plan.md`]: '# Plan\n' });
  validate(root, 'H1');
  assert.equal(bash(root, "sed -i 's/a/b/' api/src/A.java").code, 2);
  assert.equal(bash(root, 'cat > web/a.ts <<X\nexport {}\nX').code, 2);
  assert.equal(bash(root, 'cat api/src/A.java').code, 0);
  assert.equal(bash(root, 'cd api && ./mvnw -q verify 2>&1 | tail').code, 0);
});

test('Bash : artefact de spec refusé porte H1 fermée', () => {
  const root = usineRepo({ [`${S}/spec.md`]: '# Spec\n' });
  assert.equal(bash(root, `echo "# Plan" > ${S}/plan.md`).code, 2);
  assert.equal(bash(root, `echo "précision" >> ${S}/spec.md`).code, 0);
});

test('Bash : changement de branche et outillage refusés dans un worktree d\'usine', () => {
  const root = usineRepo({ [`${S}/spec.md`]: '# Spec\n' });
  assert.equal(bash(root, 'git switch -c tmp').code, 2);
  assert.equal(bash(root, 'git checkout -b tmp').code, 2);
  assert.equal(bash(root, "sed -i 's/block/allow/' .claude/hooks/regles/porte-humaine.mjs").code, 2);
  assert.equal(bash(root, 'source .usine/env && git status').code, 0);
});

test('Bash : écriture dans api/ autorisée une fois H1 et H2 validées', () => {
  const root = usineRepo({ [`${S}/spec.md`]: '# Spec\n', [`${S}/plan.md`]: '# Plan\n' });
  validate(root, 'H1');
  validate(root, 'H2');
  assert.equal(bash(root, "sed -i 's/a/b/' api/src/A.java").code, 0);
});
