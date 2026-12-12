import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repo, write } from './helpers.mjs';

test('performance : 500 lignes contrôlées en moins de 0,5 s (SC-006)', () => {
  const root = repo();
  const content = Array.from({ length: 500 }, (_, i) => `<div class="ms-${i % 8} p-2 text-start bg-navy">Ligne ${i} left right</div>`).join('\n');
  write(root, 'web/projects/site/src/app/warm.html', 'x');
  const t = performance.now();
  const r = write(root, 'web/projects/site/src/app/big.html', content);
  const ms = performance.now() - t;
  assert.equal(r.code, 0);
  assert.ok(ms < 500, `${ms.toFixed(0)} ms`);
});
