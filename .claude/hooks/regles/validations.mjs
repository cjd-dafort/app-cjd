// Registre des validations humaines de l'usine (ADR-0010, lot 6).
// Fichier <git-common-dir>/usine-validations, hors de tout worktree, une ligne par validation :
//   <spec> <porte> <sha256 du fichier relu> <date ISO>
// Écrit seulement par scripts/usine/valider.sh, qui exige un terminal interactif hors Claude Code.
// Une porte est ouverte si la dernière ligne <spec> <porte> porte l'empreinte du fichier tel qu'il est maintenant :
// un fichier modifié après validation referme la porte.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const GATE_FILE = { H1: 'spec.md', H2: 'plan.md' };
export const SPEC_NAME = /^\d{3}(\.\d+)?-[a-z0-9-]+$/;

export function registryPath(root) {
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return join(common, 'usine-validations');
  } catch {
    return null;
  }
}

export const sha256 = (file) => (existsSync(file) ? createHash('sha256').update(readFileSync(file)).digest('hex') : null);

/** Dernière validation enregistrée pour <spec> <porte> : { hash, date } ou null. */
export function lastValidation(root, spec, gate) {
  const reg = registryPath(root);
  if (!reg || !existsSync(reg)) return null;
  let found = null;
  for (const line of readFileSync(reg, 'utf8').split('\n')) {
    const [s, g, hash, date] = line.trim().split(/\s+/);
    if (s === spec && g === gate) found = { hash, date };
  }
  return found;
}

/** Porte ouverte : validation enregistrée ET fichier inchangé depuis. */
export function gateOpen(root, spec, gate) {
  const v = lastValidation(root, spec, gate);
  if (!v) return false;
  return v.hash === sha256(join(root, 'specs', spec, GATE_FILE[gate]));
}

/** Spec du worktree d'usine (.usine/env), ou null hors usine. */
export function usineSpec(root) {
  const env = join(root, '.usine', 'env');
  if (!existsSync(env)) return null;
  const m = readFileSync(env, 'utf8').match(/^export USINE_SPEC=(\S+)$/m);
  return m && SPEC_NAME.test(m[1]) ? m[1] : null;
}

export function currentBranch(root) {
  try {
    return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}
