// RTL : uniquement des utilitaires et propriétés CSS logiques dans le front.
import { isFrontCode, lineOf } from './front.mjs';

const UTIL = /(^|[\s"'`:{,[!])(-?)(scroll-ml|scroll-mr|scroll-pl|scroll-pr|ml|mr|pl|pr|left|right|text-left|text-right|border-l|border-r|rounded-tl|rounded-tr|rounded-bl|rounded-br|rounded-l|rounded-r|float-left|float-right|clear-left|clear-right)(?=-[\w[]|["'`\s,\]}]|$)(-[\w.[\]/%#-]+)?/g;
const LOGICAL = { ml: 'ms', mr: 'me', pl: 'ps', pr: 'pe', left: 'start', right: 'end', 'text-left': 'text-start', 'text-right': 'text-end', 'border-l': 'border-s', 'border-r': 'border-e', 'rounded-l': 'rounded-s', 'rounded-r': 'rounded-e', 'rounded-tl': 'rounded-ss', 'rounded-tr': 'rounded-se', 'rounded-bl': 'rounded-es', 'rounded-br': 'rounded-ee', 'float-left': 'float-start', 'float-right': 'float-end', 'clear-left': 'clear-start', 'clear-right': 'clear-end', 'scroll-ml': 'scroll-ms', 'scroll-mr': 'scroll-me', 'scroll-pl': 'scroll-ps', 'scroll-pr': 'scroll-pe' };
const PROP = /(^|[;{\s])((?:margin|padding|border|scroll-margin|scroll-padding)-(?:left|right)(?:-[a-z]+)?|border-(?:top|bottom)-(?:left|right)-radius|left|right)\s*:|(?:text-align|float|clear)\s*:\s*(left|right)\b/g;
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
          const fix = prop
            ? `remplacer ${prop} par ${PROP_LOGICAL[prop] ?? 'la propriété logique (*-inline-start / *-inline-end, border-start-start-radius…)'}`
            : `remplacer ${m[3]} par ${m[3] === 'left' ? 'start' : 'end'} (inline-start / inline-end pour float et clear)`;
          block.push({ excerpt: `ligne ${line} : ${l}`, fix });
        }
      }
      for (const s of classSpans(text, ext)) {
        // Variantes ltr: / rtl: = surcharge explicite d'un sens (ex. icône) : admises (bilingue-rtl.md).
        const value = s.value.replace(/\S*\b(?:ltr|rtl):\S*/g, (t) => ' '.repeat(t.length));
        for (const m of value.matchAll(UTIL)) {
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
