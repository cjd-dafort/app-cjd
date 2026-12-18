#!/usr/bin/env node
// PreToolUse (Bash) : portes humaines de l'usine (ADR-0010, lot 6). Complète garde-fichiers.mjs, qui ne voit que
// Edit/Write/MultiEdit. Heuristique : refuse les commandes qui
//   - touchent au registre des validations ou à scripts/usine/valider.sh (réservés à l'humain, toujours) ;
//   - changent de branche dans un worktree d'usine ;
//   - écrivent dans api/, web/, infra/ alors que la porte de la spec est fermée ;
//   - écrivent un artefact de specs/<spec>/ autre que spec.md alors que H1 est fermée.
// Code 2 + stderr = commande refusée ; erreur interne = commande autorisée (la revue reste le filet).
import { fileURLToPath } from 'node:url';
import { codeBlocked, specBlocked } from './regles/porte-humaine.mjs';
import { usineSpec } from './regles/validations.mjs';

const GUARD_PATH = /(\.claude\/(hooks|settings)|scripts\/usine\/|\.specify\/usine\/|\.usine\/)/;

// Indices d'écriture dans une commande shell.
const WRITES = /(\bsed\s+(-[a-zA-Z]*i|--in-place)|(?<![0-9&])>(?!&|\s*\/dev\/null)|\btee\b|\bcp\b|\bmv\b|\binstall\b|\btouch\b|\brm\b|\bln\b|\bpatch\b|\bgit\s+(apply|am|restore|checkout\s+\S*\s*--|stash\s+(pop|apply)|cherry-pick|merge|revert)\b|\bperl\s+-[a-zA-Z]*[pi]|\bpython3?\b|\bnode\s+-e|\bdd\b|\btruncate\b)/;
const CODE_PATH = /(^|[\s'"=/.])(api|web|infra)\//;
const SPEC_PATH = /specs\/([0-9]{3}(?:\.[0-9]+)?-[a-z0-9-]+)\/([\w./-]+)/g;

export function judge(command, root) {
  if (/usine-validations|valider\.sh/.test(command)) {
    return { excerpt: 'registre ou script de validation', fix: "la validation d'une porte est faite par l'humain, dans son terminal" };
  }
  if (usineSpec(root) && /\bgit\s+(switch|checkout\s+(-[bB]\b|[^-\s]\S*\s*$)|branch\s+(-[mMcC]|\S+\s*$))/.test(command)) {
    return { excerpt: 'changement de branche dans un worktree d\'usine', fix: 'rester sur la branche de la spec' };
  }
  if (!WRITES.test(command)) return null;
  if (usineSpec(root) && GUARD_PATH.test(command)) {
    return { excerpt: "écriture dans l'outillage de l'usine", fix: "ne pas modifier l'outillage depuis une session de spec ; le signaler à l'humain" };
  }
  if (CODE_PATH.test(command)) {
    const v = codeBlocked(root);
    if (v) return v;
  }
  for (const [, dir, file] of command.matchAll(SPEC_PATH)) {
    const v = specBlocked(root, dir, file);
    if (v) return v;
  }
  return null;
}

async function hook() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const input = JSON.parse(raw || '{}');
  const command = input.tool_input?.command ?? '';
  const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const v = judge(command, root);
  if (v) {
    process.stderr.write(
      `Refusé par .claude/hooks/garde-bash.mjs\n— règle porte-humaine (.claude/rules/qualite-revues.md)\n  Motif : ${v.excerpt}\n  Correction : ${v.fix}\n`,
    );
    process.exit(2);
  }
  process.exit(0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  hook().catch((e) => {
    process.stderr.write(`garde-bash : erreur interne (${e?.message ?? e}), commande autorisée\n`);
    process.exit(0);
  });
}
