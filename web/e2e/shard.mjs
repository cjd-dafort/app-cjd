/**
 * SPEC 028 : lance un lot des parcours E2E, réparti selon les durées mesurées (`durations.json`, en secondes).
 * Usage (depuis web/) : `npm run e2e:shard -- <lot>/<nombre>` ; avec `--dry-run`, affiche les lots sans rien lancer.
 *
 * `--shard` de Playwright répartit par nombre de tests : un lot peut durer trois fois plus qu'un autre. Ici, le groupe
 * le plus long va toujours dans le lot le plus léger. Les tests d'un fichier restent ensemble, dans leur ordre ; seul
 * `widths.spec.ts` est découpé test par test. La liste des tests vient de Playwright : aucun ne peut être oublié.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const DEFAULT_SECONDS = 3; // test sans mesure (nouveau fichier)
const WIDTH_SECONDS = 23; // balayage du backoffice à une largeur

const [, index, count] = (/^(\d+)\/(\d+)$/.exec(process.argv[2] ?? '') ?? []).map(Number);
if (!(index >= 1 && index <= count)) {
  console.error('Usage : npm run e2e:shard -- <lot>/<nombre> [--dry-run]');
  process.exit(1);
}

const projects = ['mobile', 'desktop', 'site-mobile', 'site-desktop', 'widths'];

function playwright(args, options) {
  return spawnSync(
    'npx',
    ['playwright', 'test', ...projects.map((name) => `--project=${name}`), ...args],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options },
  );
}

/** Tests connus de Playwright : `{ project, file, titles }`. */
function list(args = []) {
  const result = playwright(['--list', '--reporter=json', ...args]);
  if (result.status !== 0) {
    console.error(result.stdout, result.stderr);
    process.exit(1);
  }
  const tests = [];
  const visit = (suite, titles) => {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) {
        tests.push({ project: test.projectName, file: spec.file, titles: [...titles, spec.title] });
      }
    }
    for (const child of suite.suites ?? []) visit(child, [...titles, child.title]);
  };
  for (const file of JSON.parse(result.stdout).suites) visit(file, []);
  return tests;
}

const line = (test) => `[${test.project}] › ${[test.file, ...test.titles].join(' › ')}`;

const durations = JSON.parse(readFileSync(new URL('./durations.json', import.meta.url), 'utf8'));
const groups = new Map();
for (const test of list()) {
  const file = `${test.project} ${test.file}`;
  const split = test.project === 'widths';
  const key = split ? line(test) : file;
  const group = groups.get(key) ?? { key, lines: [], seconds: split ? 0 : durations[file] };
  if (split) group.seconds = test.titles[0].startsWith('backoffice') ? WIDTH_SECONDS : 5;
  group.lines.push(line(test));
  groups.set(key, group);
}

const shards = Array.from({ length: count }, () => ({ seconds: 0, lines: [] }));
const weight = (group) => group.seconds ?? group.lines.length * DEFAULT_SECONDS;
for (const group of [...groups.values()].sort(
  (a, b) => weight(b) - weight(a) || (a.key < b.key ? -1 : 1),
)) {
  const lightest = shards.reduce((best, shard) => (shard.seconds < best.seconds ? shard : best));
  lightest.seconds += weight(group);
  lightest.lines.push(...group.lines);
}
shards.forEach((shard, i) =>
  console.log(`lot ${i + 1} : ${shard.lines.length} tests, ~${Math.round(shard.seconds)} s`),
);

const shard = shards[index - 1];
// Hors de `test-results/`, que Playwright vide au démarrage.
const file = `node_modules/.cache/e2e-shard-${index}-of-${count}.txt`;
mkdirSync('node_modules/.cache', { recursive: true });
writeFileSync(file, shard.lines.join('\n') + '\n');

// Une ligne que Playwright ne reconnaît pas serait ignorée en silence : on vérifie que tout le lot est retenu.
const kept = new Set(list([`--test-list=${file}`]).map(line));
const missing = shard.lines.filter((test) => !kept.has(test));
if (missing.length > 0 || kept.size !== shard.lines.length) {
  console.error(`Lot ${index} incomplet :\n${missing.join('\n')}`);
  process.exit(1);
}
if (!process.argv.includes('--dry-run')) {
  process.exit(playwright([`--test-list=${file}`], { stdio: 'inherit' }).status ?? 1);
}
