// Génère la page de maintenance statique (SPEC 012, FR-026, R-07) : dist/maintenance/index.html.
// Les textes viennent des dictionnaires du site (clés maintenance.title, maintenance.message, maintenance.retry),
// jamais du gabarit : FR et AR restent à égalité et se relisent au même endroit que le reste du site.
// Usage : node scripts/build-maintenance.mjs (depuis web/ ; enchaîné par « npm run build »).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEYS = ['title', 'message', 'retry'];

const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function texts(lang) {
  const dictionary = JSON.parse(readFileSync(join(web, `projects/site/src/i18n/${lang}.json`), 'utf8'));
  return Object.fromEntries(
    KEYS.map((key) => {
      const value = dictionary.maintenance?.[key];
      if (typeof value !== 'string' || value.trim() === '') {
        throw new Error(`Clé manquante dans ${lang}.json : maintenance.${key}`);
      }
      return [key, escapeHtml(value)];
    }),
  );
}

const values = { fr: texts('fr'), ar: texts('ar') };
const html = readFileSync(join(web, 'maintenance/index.template.html'), 'utf8').replace(
  /\{\{\s*(fr|ar)\.([a-z]+)\s*\}\}/g,
  (match, lang, key) => {
    if (!(key in values[lang])) throw new Error(`Repère inconnu dans le gabarit : ${match}`);
    return values[lang][key];
  },
);

if (html.includes('{{')) throw new Error('Repère non remplacé dans le gabarit de maintenance');

const out = join(web, 'dist/maintenance');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), html);
console.log(`Page de maintenance écrite : ${join(out, 'index.html')}`);
