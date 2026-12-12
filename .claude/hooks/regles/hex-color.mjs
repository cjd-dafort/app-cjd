// Couleurs : uniquement les jetons de design, jamais de couleur en dur dans le front.
import { isFrontCode, lineOf } from './front.mjs';

const EXEMPT = [/^web\/projects\/ui\/src\/styles\/tokens\.css$/, /\.svg$/, /^web\/maintenance\//, /^web\/e2e\//];
const COLOR = /(?<![\w&/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|\b(?:rgba?|hsla?|oklch)\(\s*\d/g;

/** Retire les blocs @theme { … } (définition des jetons dans les styles globaux). */
function withoutTheme(text) {
  return text.replace(/@theme[^{]*\{[^}]*\}/g, (b) => b.replace(/[^\n]/g, ' '));
}

export default {
  id: 'hex-color',
  ruleFile: 'maquette-design.md',
  scannable: true,
  applies: (path) => isFrontCode(path) && !EXEMPT.some((r) => r.test(path)),
  check: ({ texts }) => {
    const block = [];
    for (const raw of texts) {
      const text = withoutTheme(raw);
      for (const m of text.matchAll(COLOR)) {
        const { line, text: l } = lineOf(text, m.index);
        block.push({
          excerpt: `ligne ${line} : ${m[0]} dans « ${l} »`,
          fix: 'utiliser un jeton de web/projects/ui/src/styles/tokens.css (bg-navy, text-gold…) ; sinon ajouter le jeton dans tokens.css et docs/design/jetons.md',
        });
      }
    }
    return { block };
  },
};
