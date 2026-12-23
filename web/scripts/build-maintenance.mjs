// Génère la page de maintenance statique (SPEC 008.2 ; SPEC 012, FR-026) : dist/maintenance/index.html.
// Les textes viennent des dictionnaires du site (clés maintenance.*, nav.brand, nav.tagline), jamais du gabarit.
// Numéro WhatsApp : téléphone principal des paramètres publics, lu à l'adresse CJD_SETTINGS_URL
// (ex. https://<domaine>/api/public/settings?lang=fr). Sans numéro valide, le repère [À CONFIRMER] remplace le bouton.
// Usage : node scripts/build-maintenance.mjs (depuis web/ ; enchaîné par « npm run build »).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const PLACEHOLDER = '[À CONFIRMER]';

const escapeHtml = (value) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

function texts(lang) {
  const dictionary = JSON.parse(
    readFileSync(join(web, `projects/site/src/i18n/${lang}.json`), 'utf8'),
  );
  const keys = [
    'maintenance.title',
    'maintenance.message',
    'maintenance.whatsapp',
    'nav.brand',
    'nav.tagline',
  ];
  return Object.fromEntries(
    keys.map((path) => {
      const [group, key] = path.split('.');
      const value = dictionary[group]?.[key];
      if (typeof value !== 'string' || value.trim() === '') {
        throw new Error(`Clé manquante dans ${lang}.json : ${path}`);
      }
      return [key, escapeHtml(value)];
    }),
  );
}

/** Les 8 chiffres du téléphone principal, ou `null`. Une panne ne fait pas échouer la construction. */
async function mainPhone(url) {
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`réponse ${response.status}`);
    const digits = String((await response.json()).settings?.main_phone?.value ?? '').replace(
      /\D/g,
      '',
    );
    if (/^\d{8}$/.test(digits)) return digits;
    console.warn('::warning::Page de maintenance : pas de téléphone principal dans les paramètres');
  } catch (error) {
    console.warn(`::warning::Page de maintenance : paramètres illisibles (${error.message})`);
  }
  return null;
}

const values = { fr: texts('fr'), ar: texts('ar') };
const label = `${values.fr.whatsapp} · <span lang="ar" dir="rtl">${values.ar.whatsapp}</span>`;
const phone = await mainPhone(process.env.CJD_SETTINGS_URL);
// Indicatif 222 : même règle que linkWhatsApp du site (settings/formats.ts).
const contact = phone
  ? `<a class="whatsapp" href="https://wa.me/222${phone}" rel="noopener noreferrer">${label}</a>`
  : `<p>${label} : <span lang="fr">${PLACEHOLDER}</span></p>`;
const logo = `data:image/png;base64,${readFileSync(join(web, 'maintenance/logo.png')).toString('base64')}`;

const html = readFileSync(join(web, 'maintenance/index.template.html'), 'utf8').replace(
  /\{\{\s*([a-z]+)(?:\.([a-z]+))?\s*\}\}/g,
  (match, name, key) => {
    const value = key ? values[name]?.[key] : { contact, logo }[name];
    if (value === undefined) throw new Error(`Repère inconnu dans le gabarit : ${match}`);
    return value;
  },
);

if (html.includes('{{')) throw new Error('Repère non remplacé dans le gabarit de maintenance');

const out = join(web, 'dist/maintenance');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), html);
console.log(
  `Page de maintenance écrite : ${join(out, 'index.html')} (WhatsApp : ${phone ? 'bouton' : PLACEHOLDER})`,
);
