// RTL : uniquement des utilitaires et propriétés CSS logiques dans le front.
import { isFrontCode, lineOf } from './front.mjs';

const UTIL = /(^|[\s"'`:{,[])(-?)(ml|mr|pl|pr|left|right|text-left|text-right|border-l|border-r|rounded-l|rounded-r)(?=-[\w[]|["'`\s,\]}]|$)(-[\w.[\]/%#-]+)?/g;
const LOGICAL = { ml: 'ms', mr: 'me', pl: 'ps', pr: 'pe', left: 'start', right: 'end', 'text-left': 'text-start', 'text-right': 'text-end', 'border-l': 'border-s', 'border-r': 'border-e', 'rounded-l': 'rounded-s', 'rounded-r': 'rounded-e' };
const PROP = /(^|[;{\s])(margin-left|margin-right|padding-left|padding-right|border-left|border-right|left|right)\s*:|text-align\s*:\s*(left|right)\b/g;
const PROP_LOGICAL = { 'margin-left': 'margin-inline-start', 'margin-right': 'margin-inline-end', 'padding-left': 'padding-inline-start', 'padding-right': 'padding-inline-end', 'border-left': 'border-inline-start', 'border-right': 'border-inline-end', left: 'inset-inline-start', right: 'inset-inline-end' };

/** Portions de texte qui portent des classes : attributs class/ngClass/[class.x], et chaînes dans les .ts. */
function classSpans(text, ext) {
  const spans = [];
  const attr = /(?:\bclass|\[class\]|\[ngClass\]|\bngClass|\[class\.([\w-]+(?:-[\w[\]]+)?)\])\s*=\s*("([^"]*)"|'([^']*)')/g;
  for (const m of text.matchAll(attr)) {
    if (m[1]) spans.push({ index: m.index, value: ` ${m[1]} ` });
    spans.push({ index: m.index, value: m[3] ?? m[4] ?? '' });
  }
  if (ext === 'ts') {
    for (const m of text.matchAll(/(?:class|host|template)[\s\S]{0,4}?[:=]\s*(['"`])([\s\S]*?)\1/g)) spans.push({ index: m.index, value: m[2] });
    for (const m of text.matchAll(/template\s*:\s*`([\s\S]*?)`/g)) for (const s of classSpans(m[1], 'html')) spans.push({ index: m.index, value: s.value });
  }
  return spans;
}

export default {
  id: 'rtl',
  ruleFile: 'bilingue-rtl.md',
  scannable: true,
  applies: isFrontCode,
  check: ({ path, texts }) => {
    const ext = path.split('.').pop();
    const block = [];
    for (const text of texts) {
      if (ext === 'css' || ext === 'scss') {
        for (const m of text.matchAll(PROP)) {
          const prop = m[2];
          const { line, text: l } = lineOf(text, m.index);
          const fix = prop ? `remplacer ${prop} par ${PROP_LOGICAL[prop]}` : `remplacer text-align: ${m[3]} par text-align: ${m[3] === 'left' ? 'start' : 'end'}`;
          block.push({ excerpt: `ligne ${line} : ${l}`, fix });
        }
      }
      for (const s of classSpans(text, ext)) {
        for (const m of s.value.matchAll(UTIL)) {
          const bad = `${m[2]}${m[3]}${m[4] ?? ''}`;
          const good = `${m[2]}${LOGICAL[m[3]]}${m[4] ?? ''}`;
          const { line } = lineOf(text, s.index);
          block.push({ excerpt: `ligne ${line} : classe « ${bad} »`, fix: `remplacer ${bad} par ${good} (propriété logique)` });
        }
      }
    }
    return { block };
  },
};
