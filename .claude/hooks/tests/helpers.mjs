// Lance le garde-fou comme Claude Code : JSON sur stdin, CLAUDE_PROJECT_DIR = dépôt temporaire.
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HOOK = fileURLToPath(new URL('../garde-fichiers.mjs', import.meta.url));

/** Dépôt git temporaire avec des fichiers { chemin: contenu } ; `committed` = fichiers suivis. */
export function repo(files = {}, committed = []) {
  const root = mkdtempSync(join(tmpdir(), 'garde-'));
  execFileSync('git', ['init', '-q'], { cwd: root });
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), c);
  }
  if (committed.length) execFileSync('git', ['add', ...committed], { cwd: root });
  return root;
}

export function run(root, toolInput, toolName = 'Write', raw) {
  const input = raw ?? JSON.stringify({ tool_name: toolName, tool_input: { ...toolInput, file_path: join(root, toolInput.file_path) } });
  const r = spawnSync(process.execPath, [HOOK], { input, env: { ...process.env, CLAUDE_PROJECT_DIR: root }, encoding: 'utf8' });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}

export const write = (root, file_path, content) => run(root, { file_path, content });
export const edit = (root, file_path, old_string, new_string) => run(root, { file_path, old_string, new_string }, 'Edit');
