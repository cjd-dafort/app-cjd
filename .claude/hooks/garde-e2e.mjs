#!/usr/bin/env node
// PreToolUse (Bash) : la suite E2E complète ne se lance pas en local (SPEC 028, FR-007) ; elle tourne en CI, où elle
// bloque la fusion. Seuls les parcours ciblés (fichier ou -g) sont autorisés.
// Code 2 + stderr = commande refusée ; erreur interne = commande autorisée, comme garde-fichiers.mjs.
import { fileURLToPath } from 'node:url';

/** Options de `playwright test` suivies d'une valeur : cette valeur n'est pas un filtre de fichiers. */
const WITH_VALUE = new Set([
  '-c', '--config', '--reporter', '-j', '--workers', '--retries', '--timeout', '--global-timeout', '--repeat-each',
  '--output', '--trace', '--max-failures', '--shard', '--tsconfig', '--ui-host', '--ui-port', '-gv', '--grep-invert',
  '--test-list-invert',
]);
const HARMLESS = new Set(['--list', '--help', '-h']);
const TARGETED = new Set(['--last-failed', '--only-changed', '--test-list']);
/** Filtre qui retient tout le dossier : `.`, `e2e/`, `web/e2e`, `e2e/*.spec.ts`, `.spec.ts`… */
const BROAD = /^(\.\/)?((\/.*\/)?web\/)?(e2e)?\/?(\*+\/?)*(\.?spec(\.ts)?)?$/;
const BROAD_GREP = /^[.*^$]*$/;

/** Découpe une ligne de shell en commandes, elles-mêmes découpées en mots (guillemets et redirections compris). */
export function commands(source) {
  // Le corps d'un heredoc est du texte (message de commit, fichier), pas une commande.
  const text = source.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, '$3').replace(/\\\n/g, ' ');
  const result = [];
  let words = [];
  let word = null;
  let quote = null;
  const endWord = () => {
    if (word !== null) words.push(word);
    word = null;
  };
  const endCommand = () => {
    endWord();
    if (words.length) result.push(words);
    words = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === '\\' && quote === '"') word += text[++i] ?? '';
      else word += c;
    } else if (c === "'" || c === '"') {
      quote = c;
      word ??= '';
    } else if (c === '\\') word = (word ?? '') + (text[++i] ?? '');
    else if (c === '#' && word === null) {
      while (i + 1 < text.length && text[i + 1] !== '\n') i++;
    } else if (c === '&' && (text[i - 1] === '>' || text[i + 1] === '>')) word = (word ?? '') + c;
    else if (/[;&|\n()]/.test(c)) endCommand();
    else if (/\s/.test(c)) endWord();
    else word = (word ?? '') + c;
  }
  endCommand();
  return result.map(withoutRedirections);
}

function withoutRedirections(words) {
  const kept = [];
  for (let i = 0; i < words.length; i++) {
    const m = /^(?:\d*|&)[<>]{1,2}(.*)$/.exec(words[i]);
    if (!m) kept.push(words[i]);
    else if (m[1] === '') i++; // cible dans le mot suivant
  }
  return kept;
}

/** Retire ce qui précède le programme : variables, `timeout 60`, `time`, `nohup`… */
function program(words) {
  let i = 0;
  for (;;) {
    if (/^\w+=/.test(words[i] ?? '') || ['env', 'time', 'nohup', 'exec', 'command', '{', '!', 'then', 'do'].includes(words[i])) i++;
    else if (words[i] === 'timeout') {
      i++;
      while (words[i]?.startsWith('-')) i += /^-[ks]$/.test(words[i]) ? 2 : 1;
      i++;
    } else return words.slice(i);
  }
}

/** Arguments reçus par Playwright : `{ kind: 'test' | 'shard', args }`, ou null si la commande est sans rapport. */
function e2eCall(words) {
  const [name, ...rest] = words;
  if (name === 'npm') {
    const run = rest.findIndex((w) => w === 'run' || w === 'run-script');
    if (run < 0) return null;
    const at = rest.findIndex((w, i) => i > run && !w.startsWith('-'));
    const script = rest[at];
    if (script !== 'e2e' && script !== 'e2e:shard') return null;
    // Avant `--`, npm garde les options pour lui : `npm run e2e --list` lancerait toute la suite.
    const after = rest.slice(at + 1);
    const sep = after.indexOf('--');
    const own = sep < 0 ? after : after.slice(0, sep);
    const args = [...own.filter((w) => !w.startsWith('-')), ...(sep < 0 ? [] : after.slice(sep + 1))];
    return { kind: script === 'e2e' ? 'test' : 'shard', args };
  }
  if (name === 'node') {
    const at = rest.findIndex((w) => /(^|\/)e2e\/shard\.mjs$/.test(w));
    return at < 0 ? null : { kind: 'shard', args: rest.slice(at + 1) };
  }
  let args = words;
  if (name === 'npx') {
    args = rest;
    while (args[0]?.startsWith('-')) args = args.slice(1);
  }
  if (!/(^|\/)playwright$/.test(args[0] ?? '') || args[1] !== 'test') return null;
  return { kind: 'test', args: args.slice(2) };
}

/** Vrai si l'appel lancerait la suite (ou un lot) sans cibler de parcours. */
function isFullRun({ kind, args }) {
  if (kind === 'shard') return !args.includes('--dry-run');
  const files = [];
  const projects = [];
  let targeted = false;
  for (let i = 0; i < args.length; i++) {
    const [option, inline] = args[i].startsWith('-') ? args[i].split(/=(.*)/s) : [null];
    if (option === null) files.push(args[i]);
    else if (HARMLESS.has(option)) return false;
    else if (option === '-g' || option === '--grep') {
      if (!BROAD_GREP.test(inline ?? args[++i] ?? '')) targeted = true;
    } else if (option === '--project') {
      if (inline !== undefined) projects.push(inline);
      else while (args[i + 1] !== undefined && !args[i + 1].startsWith('-')) projects.push(args[++i]);
    } else if (TARGETED.has(option)) {
      targeted = true;
      if (option === '--test-list' && inline === undefined) i++;
    } else if (WITH_VALUE.has(option) && inline === undefined) i++;
  }
  if (targeted) return false;
  if (projects.length && projects.every((p) => p === 'admin-lighthouse')) return false;
  return files.length === 0 || files.some((f) => BROAD.test(f));
}

export function refused(source) {
  return commands(source).some((raw) => {
    const words = program(raw);
    const inline = /^(ba|z)?sh$/.test(words[0] ?? '') ? words.findIndex((w) => /^-\w*c$/.test(w)) : -1;
    if (inline > 0) return refused(words[inline + 1] ?? '');
    const call = e2eCall(words);
    return call !== null && isFullRun(call);
  });
}

async function hook() {
  let brut = '';
  for await (const morceau of process.stdin) brut += morceau;
  const command = JSON.parse(brut || '{}').tool_input?.command ?? '';
  if (!refused(command)) return;
  process.stderr.write(
    `Refusé par .claude/hooks/garde-e2e.mjs — règle e2e-cible (.claude/rules/qualite-revues.md)
  Motif : la suite E2E complète ne se lance pas en local ; la CI l'exécute et bloque la fusion.
  Correction : ne lancer que les parcours affectés, en mobile et desktop, par exemple
  npx playwright test e2e/cash.spec.ts --project=mobile --project=desktop\n`,
  );
  process.exitCode = 2;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  hook().catch((e) => {
    process.stderr.write(`garde-e2e : erreur interne (${e?.message ?? e}), commande autorisée\n`);
    process.exit(0);
  });
}
