import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { repo, write, edit } from './helpers.mjs';

const S = 'specs/026-exemple';
const branch = (root, name) => execFileSync('git', ['checkout', '-q', '-b', name], { cwd: root });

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

test('H1 : plan.md accepté une fois spec.md validé', () => {
  const root = repo({ [`${S}/spec.md`]: 'Validé: 2026-12-15\n# Spec\n' });
  assert.equal(write(root, `${S}/plan.md`, '# Plan\n').code, 0);
});

test('marqueur : la session ne peut pas ajouter « Validé: »', () => {
  const root = repo({ [`${S}/spec.md`]: '# Spec\n' });
  const r = edit(root, `${S}/spec.md`, '# Spec', 'Validé: 2026-12-15\n# Spec');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /seul l'humain/);
});

test('marqueur : réécrire un fichier déjà validé reste possible', () => {
  const root = repo({ [`${S}/spec.md`]: 'Validé: 2026-12-15\n# Spec\n' });
  assert.equal(write(root, `${S}/spec.md`, 'Validé: 2026-12-15\n# Spec corrigée\n').code, 0);
});

test('H2 : code refusé sur la branche de spec tant que plan.md n\'est pas validé', () => {
  const root = repo({ [`${S}/spec.md`]: 'Validé: 2026-12-15\n', [`${S}/plan.md`]: '# Plan\n', 'README.md': 'x' }, ['README.md']);
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'init'], { cwd: root });
  branch(root, '026-exemple');
  const r = write(root, 'api/src/main/java/A.java', 'class A {}');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /porte H2/);
});

test('H2 : code accepté une fois plan.md validé, et hors branche de spec', () => {
  const root = repo({ [`${S}/spec.md`]: 'Validé: 2026-12-15\n', [`${S}/plan.md`]: 'Validé: 2026-12-16\n', 'README.md': 'x' }, ['README.md']);
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'init'], { cwd: root });
  branch(root, '026-exemple');
  assert.equal(write(root, 'web/a.ts', 'export {}').code, 0);
  const other = repo({ [`${S}/plan.md`]: '# Plan\n' });
  assert.equal(write(other, 'web/a.ts', 'export {}').code, 0);
});

test('specs livrées avant les portes : non soumises', () => {
  const root = repo({ 'specs/025-donnees-demo-flyway/spec.md': '# Spec\n' });
  assert.equal(write(root, 'specs/025-donnees-demo-flyway/plan.md', '# Plan\n').code, 0);
});
