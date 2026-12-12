#!/usr/bin/env node
// PreToolUse (Edit|Write|MultiEdit) : garde-fous à l'écriture (spec 023).
// Chaque règle est un module de ./regles/ : applies(path) et check(ctx) → { block: [], warn: [] }.
// Code 2 + stderr = écriture refusée ; avertissement = JSON additionalContext sur stdout ;
// erreur interne = écriture autorisée (FR-015), la CI reste le filet.
// Usage hors hook : node garde-fichiers.mjs --scan  (balaye les fichiers suivis par git, FR-018).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES } from './regles/index.mjs';

const ICI = fileURLToPath(new URL('.', import.meta.url));

/** Textes nouvellement écrits (FR-018 : seul le nouveau texte est contrôlé). */
export function newTexts(toolInput = {}) {
  if (typeof toolInput.content === 'string') return [toolInput.content];
  if (Array.isArray(toolInput.edits)) return toolInput.edits.map((e) => e.new_string ?? '');
  if (typeof toolInput.new_string === 'string') return [toolInput.new_string];
  return [];
}

export function evaluate(path, ctx) {
  const block = [];
  const warn = [];
  for (const rule of RULES) {
    if (!rule.applies(path)) continue;
    if (ctx.scan && !rule.scannable) continue; // le balayage ne concerne que les règles de contenu
    const r = rule.check({ ...ctx, path }) ?? {};
    for (const v of r.block ?? []) block.push({ rule: rule.id, ruleFile: rule.ruleFile, ...v });
    for (const v of r.warn ?? []) warn.push({ rule: rule.id, ruleFile: rule.ruleFile, ...v });
  }
  return { block, warn };
}

const format = (v) =>
  `— règle ${v.rule} (.claude/rules/${v.ruleFile})\n  Motif : ${v.excerpt}\n  Correction : ${v.fix}`;

async function hook() {
  let brut = '';
  for await (const morceau of process.stdin) brut += morceau;
  const entree = JSON.parse(brut || '{}');
  const toolInput = entree.tool_input ?? {};
  const fichier = toolInput.file_path ?? '';
  const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const path = relative(root, fichier).replaceAll('\\', '/');
  const { block, warn } = evaluate(path, { root, toolInput, texts: newTexts(toolInput) });
  if (block.length) {
    process.stderr.write(`Refusé par .claude/hooks/garde-fichiers.mjs (${path})\n${block.map(format).join('\n')}\n`);
    process.exit(2);
  }
  if (warn.length) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          additionalContext: `Avertissement de .claude/hooks/garde-fichiers.mjs (${path})\n${warn.map(format).join('\n')}`,
        },
      }),
    );
  }
  process.exit(0);
}

function scan() {
  const root = join(ICI, '..', '..');
  const files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  let n = 0;
  for (const path of files) {
    let content;
    try {
      content = readFileSync(join(root, path), 'utf8');
    } catch {
      continue;
    }
    const toolInput = { file_path: join(root, path), content };
    const { block } = evaluate(path, { root, toolInput, texts: [content], scan: true });
    for (const v of block) {
      n++;
      console.log(`${path} ${format(v)}`);
    }
  }
  console.log(`${n} écart(s).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--scan')) scan();
  else
    hook().catch((e) => {
      process.stderr.write(`garde-fichiers : erreur interne (${e?.message ?? e}), écriture autorisée\n`);
      process.exit(0);
    });
}
