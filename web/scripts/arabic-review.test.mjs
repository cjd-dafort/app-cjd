import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { collect, isUpToDate, render } from './arabic-review.mjs';

const read = (name) =>
  JSON.parse(
    readFileSync(new URL(`../projects/site/src/i18n/${name}.json`, import.meta.url), 'utf8'),
  );
const dictionaries = () => ({ fr: read('fr'), ar: read('ar') });
const ARABIC = /[\u0600-\u06ff]/;

const flat = (value, path = '') =>
  typeof value === 'string'
    ? [path]
    : Object.entries(value).flatMap(([key, child]) => flat(child, path ? `${path}.${key}` : key));

test('chaque texte couvert figure avec son écran, son français et son arabe (US4-1)', () => {
  const { fr, ar } = dictionaries();
  const rows = collect(fr, ar);
  const covered = flat(fr).filter(
    (key) =>
      /^(news|transparency|verifyCard|nav|footer)\./.test(key) ||
      ['hero.preview', 'contact.whatsappMessage', 'image.descriptionMissing'].includes(key),
  );
  assert.deepEqual(rows.map((row) => row.key).sort(), covered.sort());
  assert.equal(new Set(rows.map((row) => row.key)).size, rows.length);
  const list = render(fr, ar);
  for (const screen of ['Actualités', 'Actualité', 'Transparence', 'Vérification', 'Commun']) {
    assert.match(list, new RegExp(`^## ${screen}`, 'm'));
  }
  assert.match(list, /\| `news\.read` \| Lire l’actualité \| اقرأ الخبر \|  \|/);
});

test('chaque colonne ne contient que sa langue, même pour les textes « autre langue »', () => {
  const { fr, ar } = dictionaries();
  const rows = collect(fr, ar);
  assert.deepEqual(
    rows.filter((row) => ARABIC.test(row.fr)).map((row) => row.key),
    [],
  );
  const crossed = rows.filter(
    (row) => row.key === 'nav.languageOther' || /^verifyCard\.status\..*\.other$/.test(row.key),
  );
  assert.equal(crossed.length, 8);
  for (const row of crossed) assert.match(row.ar, ARABIC, row.key);
});

test('corrections, relecteur, date et accord survivent à la régénération (US4-2)', () => {
  const { fr, ar } = dictionaries();
  const reviewed = render(fr, ar)
    .replace(/(\| `news\.read` .*\|)  \|/, '$1 طالع \\| الخبر |')
    .replace('| [À DÉSIGNER] |  |  |  |', '| Personne test | 2027-01-05 | oui | abc123 |');
  const next = render(fr, ar, reviewed);
  assert.match(next, /`news\.read` .*\| طالع \\\| الخبر \|/);
  assert.match(next, /\| Personne test \| 2027-01-05 \| oui \| abc123 \|/);
  assert.equal(render(fr, ar, next), next);
});

test('une barre verticale tapée sans échappement ne coupe pas la correction', () => {
  const { fr, ar } = dictionaries();
  const reviewed = render(fr, ar).replace(/(\| `news\.read` .*\|)  \|/, '$1 طالع | الخبر |');
  assert.match(render(fr, ar, reviewed), /`news\.read` .*\| طالع \\\| الخبر \|/);
});

test('une correction reportée dans le dictionnaire est vidée', () => {
  const { fr, ar } = dictionaries();
  const reviewed = render(fr, ar).replace(/(\| `news\.read` .*\|)  \|/, '$1 طالع الخبر |');
  ar.news.read = 'طالع الخبر';
  assert.match(
    render(fr, ar, reviewed),
    /\| `news\.read` \| Lire l’actualité \| طالع الخبر \|  \|/,
  );
});

test('à jour ou non : textes et empreinte comptent, l’accord absent ne bloque pas', () => {
  const { fr, ar } = dictionaries();
  const list = render(fr, ar);
  assert.equal(isUpToDate(fr, ar, list), true);
  assert.equal(isUpToDate(fr, ar, list.replace(/(\| `news\.read` .*\|)  \|/, '$1 تصحيح |')), true);
  ar.news.read = 'نص آخر';
  assert.equal(isUpToDate(fr, ar, list), false);
  assert.equal(isUpToDate(fr, ar, ''), false);
});

test('une clé absente ou vide est nommée', () => {
  const missing = dictionaries();
  delete missing.ar.news.read;
  assert.throws(() => collect(missing.fr, missing.ar), /news\.read/);
  const empty = dictionaries();
  empty.ar.hero.preview = ' ';
  assert.throws(() => collect(empty.fr, empty.ar), /hero\.preview/);
  const both = dictionaries();
  delete both.fr.image.descriptionMissing;
  delete both.ar.image.descriptionMissing;
  assert.throws(() => collect(both.fr, both.ar), /image\.descriptionMissing/);
});

test('commande : écrit la liste, puis --check rend 0, et 1 sans rien écrire si elle a changé', () => {
  const script = fileURLToPath(new URL('./arabic-review.mjs', import.meta.url));
  const file = join(mkdtempSync(join(tmpdir(), 'cjd-review-')), 'relecture', 'liste.md');
  const env = { ...process.env, ARABIC_REVIEW_FILE: file };
  const check = () => spawnSync(process.execPath, [script, '--check'], { env }).status;
  assert.equal(check(), 1);
  execFileSync(process.execPath, [script], { env, stdio: 'ignore' });
  assert.equal(check(), 0);
  const stale = readFileSync(file, 'utf8').replace('اقرأ الخبر', 'نص قديم');
  writeFileSync(file, stale);
  assert.equal(check(), 1);
  assert.equal(readFileSync(file, 'utf8'), stale);
});
