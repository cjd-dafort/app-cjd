import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Liste minimale des garde-fous de .claude/settings.json (ADR-0010, lot 1).
// Un réglage local qui en retire un fait échouer la CI.
const settingsPath = fileURLToPath(new URL('../../settings.json', import.meta.url));
const settings = JSON.parse(readFileSync(settingsPath, 'utf8'));

const REQUIRED_DENY = [
  'Read(./.env)',
  'Read(./**/.env)',
  'Read(./**/.env.*.local)',
  'Read(./**/*.pem)',
  'Read(./**/*.key)',
  'Read(./infra/backups/**)',
  'Edit(./**/.env)',
  'Bash(git push --force *)',
  'Bash(git push -f *)',
  'Bash(git reset --hard *)',
  'Bash(rm -rf *)',
  'Bash(curl *)',
  'Bash(wget *)',
  'Bash(git push origin main*)',
  'Bash(git push origin HEAD:main*)',
  'Bash(git branch -D *)',
  'Bash(git push origin --delete *)',
];

const REQUIRED_ASK = [
  'Bash(docker compose -f infra/compose.yml *)',
  'Bash(ssh *)',
  'Bash(scp *)',
  'Bash(gh pr merge *)',
];

const HOOK_COMMANDS = ['garde-fichiers.mjs', 'formater.mjs', 'garde-bash.mjs'];

test('settings : toutes les règles deny minimales sont présentes', () => {
  const deny = settings.permissions?.deny ?? [];
  const missing = REQUIRED_DENY.filter((r) => !deny.includes(r));
  assert.deepEqual(missing, [], `règles deny manquantes : ${missing.join(', ')}`);
});

test('settings : toutes les règles ask minimales sont présentes', () => {
  const ask = settings.permissions?.ask ?? [];
  const missing = REQUIRED_ASK.filter((r) => !ask.includes(r));
  assert.deepEqual(missing, [], `règles ask manquantes : ${missing.join(', ')}`);
});

test('settings : aucune règle minimale n\'est autorisée sans condition', () => {
  const allow = settings.permissions?.allow ?? [];
  const leaked = [...REQUIRED_DENY, ...REQUIRED_ASK].filter((r) => allow.includes(r));
  assert.deepEqual(leaked, [], `règles présentes dans allow : ${leaked.join(', ')}`);
});

test('settings : les hooks de garde et de formatage sont branchés', () => {
  const commands = Object.values(settings.hooks ?? {})
    .flat()
    .flatMap((m) => m.hooks ?? [])
    .map((h) => h.command ?? '');
  for (const name of HOOK_COMMANDS) {
    assert.ok(commands.some((c) => c.includes(name)), `hook absent : ${name}`);
  }
});
