import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repo, write } from './helpers.mjs';

const root = repo();
const C = 'web/projects/admin/src/app/pages/news/news';

test('hex-color : couleurs en dur refusées', () => {
  let r = write(root, `${C}.css`, ':host { color: #1a2b3c; }');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /tokens\.css/);
  assert.match(r.stderr, /maquette-design\.md/);
  assert.equal(write(root, `${C}.html`, '<div class="bg-[#fff]"></div>').code, 2);
  assert.equal(write(root, `${C}.ts`, "const c = 'rgb(0, 0, 0)';").code, 2);
});

test('hex-color : exemptions et faux positifs acceptés', () => {
  const ok = [
    [`${C}.html`, '<a href="#main">Aller</a><a href="/fr/#contact">c</a> &#160;'],
    [`${C}.css`, ':host { color: var(--color-navy); }'],
    ['web/projects/ui/src/styles/tokens.css', '@theme { --color-navy: #0b1f3a; }'],
    ['web/projects/site/src/styles.css', '@theme {\n  --color-x: #123456;\n}\nbody { color: var(--color-x); }'],
    ['web/projects/site/public/logo.svg', '<svg fill="#fff"/>'],
    ['web/maintenance/index.template.html', '<style>body{color:#000}</style>'],
    [`${C}.spec.ts`, "expect(c).toBe('#ffffff')"],
    ['web/e2e/x.spec.ts', "'#ffffff'"],
  ];
  for (const [f, c] of ok) assert.equal(write(root, f, c).code, 0, `${f} : ${c}`);
});
