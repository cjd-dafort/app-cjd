import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repo, write } from './helpers.mjs';

const root = repo();
const S = 'web/projects/site/src/app/pages/home/home.ts';

test('ssr : window sans garde → avertissement seulement', () => {
  const r = write(root, S, 'export const w = () => window.innerWidth;');
  assert.equal(r.code, 0);
  assert.match(JSON.parse(r.stdout).hookSpecificOutput.additionalContext, /afterNextRender/);
});

test('ssr : sous garde, ou hors site → rien', () => {
  for (const [f, c] of [
    [S, 'afterNextRender(() => window.scrollTo(0, 0));'],
    [S, 'if (isPlatformBrowser(this.id)) localStorage.getItem("x");'],
    ['web/projects/admin/src/app/x.ts', 'window.print();'],
    ['web/projects/site/src/app/x.spec.ts', 'window.print();'],
  ]) assert.equal(write(root, f, c).stdout, '', f);
});
