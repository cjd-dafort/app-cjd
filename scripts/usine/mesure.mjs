#!/usr/bin/env node
// Usine logicielle (ADR-0010, lot 5) : indicateurs par spec.
//   node scripts/usine/mesure.mjs <spec>     écrit specs/<spec>/usine.json dans le worktree de la spec
//   node scripts/usine/mesure.mjs --tableau  tableau des specs mesurées (Markdown)
// Sources : git (cycle, reprises, validations), registre usine-notifie (début d'attente aux portes),
// gh (fusion de la PR), journaux Claude Code ~/.claude/projects (jetons, par champ gitBranch).
// « escaped_defects » n'est jamais calculé : saisi à la main (cartes Trello étiquetées), conservé tel quel.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const sh = (cmd, args, cwd) => {
  try {
    return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};
const ROOT = sh('git', ['rev-parse', '--show-toplevel']);
const COMMON = sh('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], ROOT);
const MAIN_ROOT = dirname(COMMON);
const WT_BASE = process.env.USINE_WORKTREES ?? join(dirname(MAIN_ROOT), 'cjd-worktrees');
const HOURS = (a, b) => (a && b ? Math.round(((Date.parse(b) - Date.parse(a)) / 36e5) * 10) / 10 : null);

/** Date du premier commit qui a introduit « Validé: » dans un fichier, ou mtime s'il n'est pas commité. */
function validatedAt(wt, file) {
  const f = join(wt, file);
  if (!existsSync(f) || !/^Validé\s*:\s*\S+/m.test(readFileSync(f, 'utf8'))) return null;
  const d = sh('git', ['log', '--reverse', '--format=%cI', '-G', '^Validé', '--', file], wt).split('\n')[0];
  return d || statSync(f).mtime.toISOString();
}

/** Registre des notifications : « <spec> <porte> <date ISO> ». */
function notifiedAt(spec, gate) {
  const reg = join(COMMON, 'usine-notifie');
  if (!existsSync(reg)) return null;
  const line = readFileSync(reg, 'utf8').split('\n').find((l) => l.startsWith(`${spec} ${gate} `));
  return line?.split(' ')[2] ?? null;
}

/** Jetons des sessions Claude Code sur la branche, dédoublonnés par requête. */
function tokens(spec, wt) {
  const base = join(homedir(), '.claude', 'projects');
  const total = { input: 0, cache_creation: 0, cache_read: 0, output: 0 };
  const seen = new Set();
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.jsonl')) {
        for (const line of readFileSync(p, 'utf8').split('\n')) {
          if (!line.includes(`"gitBranch":"${spec}"`) || !line.includes('"usage"')) continue;
          let o;
          try {
            o = JSON.parse(line);
          } catch {
            continue;
          }
          const u = o.message?.usage;
          const id = o.requestId ?? o.uuid;
          if (!u || seen.has(id) || !String(o.cwd ?? '').startsWith(wt)) continue;
          seen.add(id);
          total.input += u.input_tokens ?? 0;
          total.cache_creation += u.cache_creation_input_tokens ?? 0;
          total.cache_read += u.cache_read_input_tokens ?? 0;
          total.output += u.output_tokens ?? 0;
        }
      }
    }
  };
  if (existsSync(base)) walk(base);
  return { ...total, requests: seen.size };
}

function measure(spec) {
  const wt = join(WT_BASE, spec);
  if (!existsSync(wt)) throw new Error(`worktree absent : ${wt}`);
  const out = join(wt, 'specs', spec, 'usine.json');
  const previous = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {};

  const start = sh('git', ['log', '--reverse', '--format=%cI', `main..${spec}`], wt).split('\n')[0] || null;
  const pr = JSON.parse(sh('gh', ['pr', 'view', spec, '--json', 'url,state,mergedAt'], wt) || '{}');
  const end = pr.mergedAt ?? null;
  const subjects = sh('git', ['log', '--format=%s', `main..${spec}`], wt).split('\n').filter(Boolean);

  const h1 = validatedAt(wt, `specs/${spec}/spec.md`);
  const h2 = validatedAt(wt, `specs/${spec}/plan.md`);
  const result = {
    spec,
    measured_at: new Date().toISOString(),
    started_at: start,
    merged_at: end,
    pr: pr.url ?? null,
    cycle_time_h: HOURS(start, end ?? new Date().toISOString()),
    done: Boolean(end),
    gate_wait_h: {
      H1: HOURS(notifiedAt(spec, 'H1'), h1),
      H2: HOURS(notifiedAt(spec, 'H2'), h2),
      H3: null, // décision maquette : pas de trace écrite datée, à compléter quand le skill en laissera une
      H4: HOURS(notifiedAt(spec, 'H4'), end),
    },
    // Convention des commits : « fix(NNN): corrections des revues … » = une reprise après revue bloquante.
    rework_count: subjects.filter((s) => /^fix\([^)]*\):.*(revue|correction)/i.test(s)).length,
    escaped_defects: previous.escaped_defects ?? null,
    tokens: tokens(spec, wt),
  };
  writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
  return { out, result };
}

function table() {
  const rows = [];
  const dirs = existsSync(WT_BASE) ? readdirSync(WT_BASE) : [];
  const files = [
    ...dirs.map((d) => join(WT_BASE, d, 'specs', d, 'usine.json')),
    ...readdirSync(join(MAIN_ROOT, 'specs')).map((d) => join(MAIN_ROOT, 'specs', d, 'usine.json')),
  ];
  const bySpec = new Map();
  for (const f of files.filter(existsSync)) {
    const m = JSON.parse(readFileSync(f, 'utf8'));
    if (!bySpec.has(m.spec) || m.measured_at > bySpec.get(m.spec).measured_at) bySpec.set(m.spec, m);
  }
  const fmt = (v) => (v == null ? '—' : String(v));
  const kt = (j) => (j ? `${Math.round((j.input + j.cache_creation + j.output) / 1000)} k (+${Math.round(j.cache_read / 1000)} k lus en cache)` : '—');
  rows.push('| Spec | État | Cycle (h) | Attente H1 / H2 / H4 (h) | Reprises | Défauts échappés | Jetons |');
  rows.push('|---|---|---|---|---|---|---|');
  for (const m of [...bySpec.values()].sort((a, b) => a.spec.localeCompare(b.spec))) {
    const a = m.gate_wait_h;
    rows.push(
      `| ${m.spec} | ${m.done ? 'fusionnée' : 'en cours'} | ${fmt(m.cycle_time_h)} | ${fmt(a.H1)} / ${fmt(a.H2)} / ${fmt(a.H4)} | ${m.rework_count} | ${fmt(m.escaped_defects)} | ${kt(m.tokens)} |`,
    );
  }
  if (bySpec.size === 0) rows.push('| aucune spec mesurée | | | | | | |');
  return rows.join('\n');
}

const arg = process.argv[2];
if (arg && arg !== '--tableau' && !/^\d{3}(\.\d+)?-[a-z0-9-]+$/.test(arg)) {
  console.error(`nom de spec invalide : ${arg}`);
  process.exit(1);
}
if (arg === '--tableau') console.log(table());
else if (arg) {
  const { out, result } = measure(arg);
  console.log(`${out}\n${JSON.stringify(result, null, 2)}`);
} else {
  console.error('usage : node scripts/usine/mesure.mjs <spec> | --tableau');
  process.exit(1);
}
