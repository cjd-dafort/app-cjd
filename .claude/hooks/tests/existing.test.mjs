import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repo, run, write } from './helpers.mjs';

test('secrets : .env refusé, infra/.env refusé, .env.example accepté', () => {
  const root = repo();
  assert.equal(write(root, '.env', 'X=1').code, 2);
  const r = write(root, 'infra/.env', 'X=1');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /infra-securite\.md/);
  assert.equal(write(root, 'infra/.env.example', 'X=').code, 0);
});

test('secrets : clés et certificats refusés', () => {
  const root = repo();
  for (const f of ['a.pem', 'b.key', 'c.p12', 'd.jks']) assert.equal(write(root, f, 'x').code, 2);
});

test('flyway : migration commitée refusée, nouvelle migration acceptée', () => {
  const m = 'api/src/main/resources/db/migration/V001__init.sql';
  const root = repo({ [m]: 'select 1;' }, [m]);
  const r = write(root, m, 'select 2;');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /base-de-donnees\.md/);
  assert.equal(write(root, 'api/src/main/resources/db/migration/V002__next.sql', 'select 1;').code, 0);
});

test('panne : entrée illisible → écriture autorisée avec signalement', () => {
  const root = repo();
  const r = run(root, {}, 'Write', '{pas du json');
  assert.equal(r.code, 0);
  assert.match(r.stderr, /erreur interne/);
});

test('écriture conforme : aucun message', () => {
  const root = repo();
  const r = write(root, 'docs/notes.md', 'margin-left: 4px; #ffffff; ml-4');
  assert.deepEqual([r.code, r.stdout, r.stderr], [0, '', '']);
});
