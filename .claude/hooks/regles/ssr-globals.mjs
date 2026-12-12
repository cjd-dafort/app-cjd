// Site rendu côté serveur : accès aux objets du navigateur seulement sous garde (avertissement).
import { lineOf } from './front.mjs';

const GLOBAL = /\b(window|document|localStorage|sessionStorage|navigator)\s*\./g;

export default {
  id: 'ssr-globals',
  ruleFile: 'front.md',
  applies: (path) => /^web\/projects\/site\/.+\.ts$/.test(path) && !/\.spec\.ts$/.test(path),
  check: ({ texts, scan }) => {
    if (scan) return {};
    const warn = [];
    for (const text of texts) {
      if (/isPlatformBrowser|afterNextRender|afterRender|DOCUMENT/.test(text)) continue;
      const m = GLOBAL.exec(text);
      GLOBAL.lastIndex = 0;
      if (m) {
        const { line, text: l } = lineOf(text, m.index);
        warn.push({ excerpt: `ligne ${line} : ${l}`, fix: 'envelopper dans afterNextRender ou isPlatformBrowser, ou injecter DOCUMENT' });
      }
    }
    return { warn };
  },
};
