import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repo, write, edit } from './helpers.mjs';

const FR = 'web/projects/site/src/i18n/fr.json';
const AR = 'web/projects/site/src/i18n/ar.json';
const base = () => repo({ [FR]: '{\n  "nav": { "home": "Accueil" }\n}\n', [AR]: '{\n  "nav": { "home": "الرئيسية" }\n}\n' });

test('i18n : clé ajoutée au FR seul → avertissement non bloquant', () => {
  const root = base();
  const r = edit(root, FR, '"home": "Accueil"', '"home": "Accueil", "menu": "Menu"');
  assert.equal(r.code, 0);
  const ctx = JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
  assert.match(ctx, /nav\.menu/);
});

test('i18n : AR laissant une divergence → refus', () => {
  const root = repo({ [FR]: '{"nav":{"home":"A","menu":"M"}}', [AR]: '{"nav":{"home":"ا"}}' });
  let r = edit(root, AR, '"home":"ا"', '"home":"ا","extra":"x"');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /nav\.menu/);
  assert.match(r.stderr, /nav\.extra/);
  r = write(root, AR, '{"nav":{"home":"ا","menu":"ق"}}');
  assert.equal(r.code, 0);
});

test('i18n : ajout cohérent, valeur vide et JSON invalide acceptés', () => {
  const root = base();
  assert.equal(write(root, AR, '{"nav":{"home":""}}').code, 0);
  assert.equal(write(root, AR, '{"nav": {').code, 0);
  const r = write(root, FR, '{"nav":{"home":"Accueil"}}');
  assert.deepEqual([r.code, r.stdout], [0, '']);
});
