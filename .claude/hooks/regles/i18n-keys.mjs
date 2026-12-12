// Dictionnaires du site : mêmes clés en FR et en AR (comparaison des clés seules).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DICT = /^web\/projects\/site\/src\/i18n\/(fr|ar)\.json$/;

function flatten(obj, prefix = '', out = new Set()) {
  for (const [k, v] of Object.entries(obj ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out.add(key);
  }
  return out;
}

/** Contenu final du fichier après l'écriture (Write, Edit ou MultiEdit). */
export function finalContent(abs, toolInput) {
  if (typeof toolInput.content === 'string') return toolInput.content;
  let text = existsSync(abs) ? readFileSync(abs, 'utf8') : '';
  const edits = Array.isArray(toolInput.edits) ? toolInput.edits : [toolInput];
  for (const e of edits) {
    if (typeof e.old_string !== 'string') continue;
    text = e.replace_all ? text.split(e.old_string).join(e.new_string ?? '') : text.replace(e.old_string, () => e.new_string ?? '');
  }
  return text;
}

const missing = (a, b) => [...a].filter((k) => !b.has(k));
const list = (keys) => keys.slice(0, 10).join(', ') + (keys.length > 10 ? ` … (+${keys.length - 10})` : '');

export default {
  id: 'i18n-keys',
  ruleFile: 'bilingue-rtl.md',
  scannable: true,
  applies: (path) => DICT.test(path),
  check: ({ path, root, toolInput, scan }) => {
    const lang = DICT.exec(path)[1];
    const other = lang === 'fr' ? 'ar' : 'fr';
    const otherPath = join(root, `web/projects/site/src/i18n/${other}.json`);
    let mine, theirs;
    try {
      mine = flatten(JSON.parse(finalContent(join(root, path), toolInput)));
      theirs = flatten(JSON.parse(readFileSync(otherPath, 'utf8')));
    } catch {
      return {}; // JSON en cours d'écriture ou illisible : pas de verdict (FR-015)
    }
    const onlyMine = missing(mine, theirs);
    const onlyTheirs = missing(theirs, mine);
    if (lang === 'fr') {
      if (scan || !onlyMine.length) return {};
      return { warn: [{ excerpt: `clés absentes de ar.json : ${list(onlyMine)}`, fix: 'ajouter ces clés dans ar.json (écriture suivante)' }] };
    }
    const block = [];
    if (onlyMine.length) block.push({ excerpt: `clés de ar.json absentes de fr.json : ${list(onlyMine)}`, fix: 'ajouter ces clés dans fr.json, ou les retirer de ar.json' });
    if (onlyTheirs.length) block.push({ excerpt: `clés de fr.json absentes de ar.json : ${list(onlyTheirs)}`, fix: 'ajouter ces clés dans ar.json dans la même écriture' });
    return { block };
  },
};
