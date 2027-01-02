import assert from 'node:assert/strict';
import { test } from 'node:test';
import { repo, write } from './helpers.mjs';

test('club-data : classeur refusé partout dans le dépôt (SPEC 038, US2-2)', () => {
  const root = repo({ '.gitignore': '/data/\n' });
  for (const f of ['Adhesions.xlsx', 'api/src/test/resources/essai.XLSX', 'docs/a.ods', 'specs/b.xls', 'docs/membres.csv', 'c.xlsb']) {
    const r = write(root, f, 'x');
    assert.equal(r.code, 2, f);
    assert.match(r.stderr, /club-data/);
  }
});

test('club-data : data/ accepté seulement tant que git l’ignore', () => {
  assert.equal(write(repo({ '.gitignore': '/data/\n' }), 'data/decisions.csv', 'x').code, 0);
  assert.equal(write(repo(), 'data/decisions.csv', 'x').code, 2);
});

test('club-data : les autres fichiers ne sont pas concernés', () => {
  const root = repo({ '.gitignore': '/data/\n' });
  for (const f of ['api/src/main/resources/db/demo/a.sql', 'docs/data/notes.md', 'web/data.ts']) {
    assert.equal(write(root, f, 'x').code, 0, f);
  }
});
