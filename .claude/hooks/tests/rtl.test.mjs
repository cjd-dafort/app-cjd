import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repo, write, edit } from './helpers.mjs';

const C = 'web/projects/site/src/app/components/hero/hero.component';
const root = repo();

test('rtl : utilitaires physiques refusés avec correction', () => {
  let r = write(root, `${C}.html`, '<div class="flex ml-4">x</div>');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /ml-4 par ms-4/);
  assert.match(r.stderr, /bilingue-rtl\.md/);
  r = edit(root, `${C}.html`, 'a', '<p class="lg:pr-2 text-right">');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /pr-2 par pe-2/);
  assert.match(r.stderr, /text-right par text-end/);
  assert.equal(write(root, `${C}.ts`, "@Component({ host: { class: 'block -mr-1' } })").code, 2);
  assert.equal(write(root, 'web/projects/admin/src/app/x.html', '<i class="left-0 absolute"></i>').code, 2);
});

test('rtl : propriétés CSS physiques refusées', () => {
  let r = write(root, `${C}.css`, ':host { margin-left: 1rem; }');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /margin-inline-start/);
  assert.equal(write(root, `${C}.css`, 'p { text-align: right }').code, 2);
});

test('rtl : formes logiques et faux positifs acceptés', () => {
  const ok = [
    [`${C}.html`, '<div class="ms-4 pe-2 text-start start-0">Tourner à left puis right</div>'],
    [`${C}.html`, '<a href="/fr/left-right" [attr.aria-label]="\'nav.left\' | transloco">x</a>'],
    [`${C}.ts`, "const left = 1; this.router.navigate(['right']); const k = 'actions.left';"],
    [`${C}.css`, ':host { margin-inline-start: 1rem; float: left; inset-inline-end: 0 }'],
    [`${C}.spec.ts`, '<div class="ml-4">'],
    ['web/e2e/a.spec.ts', '<div class="ml-4">'],
    ['docs/x.md', 'ml-4'],
  ];
  for (const [f, c] of ok) assert.equal(write(root, f, c).code, 0, `${f} : ${c}`);
});
