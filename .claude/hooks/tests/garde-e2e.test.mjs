import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { refused } from '../garde-e2e.mjs';

const HOOK = fileURLToPath(new URL('../garde-e2e.mjs', import.meta.url));
const run = (input) => spawnSync(process.execPath, [HOOK], { input, encoding: 'utf8' });

const REFUSED = [
  'npm run e2e',
  'cd web && npm run e2e',
  'npm --prefix web run e2e 2>&1 | tail -20',
  'npm run e2e --list', // npm garde l'option pour lui : toute la suite partirait
  'npm run e2e -- --project=mobile',
  'npx playwright test',
  'npx playwright test > /tmp/e2e.log 2>&1',
  'npx playwright test --project mobile desktop',
  'npx playwright test --project=mobile --workers 1',
  'npx playwright test e2e/',
  'npx playwright test ./e2e',
  'npx playwright test e2e/*.spec.ts',
  'npx playwright test e2e/cash.spec.ts e2e',
  'npx playwright test -g ".*"',
  'E2E_PSQL="docker exec -i db psql" timeout 600 npx playwright test',
  'bash -c "cd web && npx playwright test"',
  'npm run e2e --prefix web',
  'npx playwright test .',
  'npm exec playwright test',
  'npm exec -- playwright test --project=mobile',
  'npm x playwright test',
  'npx --prefix web playwright test',
  'if npm run e2e; then echo ok; fi',
  'npm run e2e:shard -- 3/12',
  'node e2e/shard.mjs 1/1',
  'npm run build && npm test && npm run e2e',
];
const ALLOWED = [
  'npx playwright test e2e/cash.spec.ts --project=mobile --project=desktop',
  'npx playwright test e2e/cash.spec.ts > /tmp/e2e.log 2>&1',
  'npx playwright test board partner --project=mobile',
  'npx playwright test widths',
  'npm run e2e -- dues',
  'npm run e2e --prefix web -- dues',
  'npm exec -- playwright test e2e/cash.spec.ts',
  'npx --prefix web playwright test cash',
  'npx playwright test --project=site-mobile -g "introuvable"',
  'npx playwright test --grep=introuvable',
  'npx playwright test --last-failed',
  'npx playwright test --list',
  'npm run e2e -- --list',
  'npm run e2e:shard -- 3/12 --dry-run',
  'npm run lighthouse:admin',
  'npx playwright test --project=admin-lighthouse',
  'npx playwright install chromium',
  'npm run build && npm test',
  'grep -rn "npm run e2e" web/README.md',
  'git commit -m "docs: npm run e2e; npx playwright test"',
  "git commit -F - <<'EOM'\ndocs(028)\n\nnpm run e2e\nEOM",
];

for (const command of REFUSED) test(`e2e : refusé — ${command}`, () => assert.equal(refused(command), true));
for (const command of ALLOWED) test(`e2e : autorisé — ${command}`, () => assert.equal(refused(command), false));

test('e2e : protocole du hook', () => {
  const r = run(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'npm run e2e' } }));
  assert.equal(r.status, 2);
  assert.match(r.stderr, /qualite-revues\.md/);
  assert.equal(run(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'ls' } })).status, 0);
  assert.equal(run('pas du JSON').status, 0); // erreur interne : commande autorisée
});
