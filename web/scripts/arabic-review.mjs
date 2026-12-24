/**
 * Liste de relecture des textes arabes (SPEC 008.1, contracts/arabic-review.md).
 *
 *   npm run review:ar              crée ou met à jour docs/relecture/008.1-textes-arabes.md
 *   npm run review:ar -- --check   échoue si la liste ne correspond plus aux dictionnaires
 *
 * Les corrections et l'accord saisis par le relecteur sont conservés. `--check` ne regarde jamais l'accord : une
 * relecture manquante se contrôle dans docs/runbooks/mise-en-production.md, pas en CI.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DICTIONARIES = new URL('../projects/site/src/i18n/', import.meta.url);
const LIST =
  process.env['ARABIC_REVIEW_FILE'] ??
  fileURLToPath(new URL('../../docs/relecture/008.1-textes-arabes.md', import.meta.url));

/** Écrans, dans l'ordre de la liste ; une clé va au premier écran qui la reconnaît. */
const SCREENS = [
  {
    title: 'Actualités (section de la page d’accueil)',
    keys: ['news.title', 'news.intro', 'news.read'],
  },
  { title: 'Actualité (page d’une actualité)', keys: ['news.*'] },
  { title: 'Transparence (section et page)', keys: ['transparency.*', 'hero.preview'] },
  { title: 'Vérification d’une carte', keys: ['verifyCard.*'] },
  {
    title: 'Commun (en-tête, pied de page et textes partagés)',
    keys: ['nav.*', 'footer.*', 'contact.whatsappMessage', 'image.descriptionMissing'],
  },
];

/** Textes volontairement écrits dans l'autre langue : leurs deux dictionnaires sont croisés. */
const OTHER_LANGUAGE = /^(nav\.languageOther|verifyCard\.status\.[^.]+\.other)$/;

const matches = (pattern, key) =>
  pattern.endsWith('.*') ? key.startsWith(pattern.slice(0, -1)) : key === pattern;

function flatten(value, path = '', target = new Map()) {
  for (const [name, child] of Object.entries(value)) {
    const key = path ? `${path}.${name}` : name;
    if (typeof child === 'object' && child !== null) flatten(child, key, target);
    else target.set(key, String(child));
  }
  return target;
}

/** Lignes `{ screen, key, fr, ar }` de la liste ; s'arrête en nommant une clé absente ou vide. */
export function collect(fr, ar) {
  const french = flatten(fr);
  const arabic = flatten(ar);
  const keys = [...new Set([...french.keys(), ...arabic.keys()])];
  const seen = new Set();
  const rows = [];
  for (const screen of SCREENS) {
    for (const pattern of screen.keys) {
      const found = keys.filter((key) => matches(pattern, key));
      if (found.length === 0)
        throw new Error(`Clé attendue absente des dictionnaires : ${pattern}`);
      for (const key of found) {
        if (seen.has(key)) continue;
        seen.add(key);
        for (const [name, texts] of [
          ['fr.json', french],
          ['ar.json', arabic],
        ]) {
          if (!texts.get(key)?.trim()) throw new Error(`Clé absente ou vide dans ${name} : ${key}`);
        }
        const crossed = OTHER_LANGUAGE.test(key);
        rows.push({
          screen: screen.title,
          key,
          fr: (crossed ? arabic : french).get(key),
          ar: (crossed ? french : arabic).get(key),
        });
      }
    }
  }
  return rows;
}

/** Change dès qu'un texte de la liste change ; recopiée par le relecteur au moment de son accord. */
export function fingerprint(rows) {
  const texts = JSON.stringify(rows.map(({ key, fr, ar }) => [key, fr, ar]));
  return createHash('sha256').update(texts).digest('hex').slice(0, 12);
}

const cell = (text) =>
  text
    .trim()
    .replace(/\s*\n\s*/g, ' ')
    .replaceAll('|', '\\|');
const cells = (line) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((text) => text.trim());

/** Ce qu'une liste existante contient : textes par clé, corrections, ligne d'accord, empreinte actuelle. */
function parse(list) {
  const rows = [];
  let approval = null;
  let inApproval = false;
  for (const line of list.split('\n')) {
    if (line.startsWith('## ')) inApproval = line.startsWith('## Accord');
    if (!line.trim().startsWith('|')) continue;
    const parts = cells(line);
    const key = /^`(.+)`$/.exec(parts[0])?.[1];
    if (key)
      rows.push({ key, fr: parts[1], ar: parts[2], correction: parts.slice(3).join(' \\| ') }); // « | » tapé tel quel : gardé.
    else if (inApproval && parts[0] !== 'Relecteur' && !/^:?-+:?$/.test(parts[0])) approval = parts;
  }
  return { rows, approval, print: /Empreinte actuelle : `([0-9a-f]+)`/.exec(list)?.[1] ?? null };
}

/** Contenu de la liste, en gardant corrections et accord de la version précédente. */
export function render(fr, ar, previous = '') {
  const rows = collect(fr, ar);
  const before = parse(previous);
  const corrections = new Map(before.rows.map((row) => [row.key, row.correction]));
  const approval = before.approval ?? ['[À DÉSIGNER]', '', '', ''];
  const correction = (row) => {
    const text = corrections.get(row.key) ?? '';
    return text === cell(row.ar) ? '' : text; // Reportée dans le dictionnaire : plus rien à corriger.
  };
  const tables = SCREENS.map(({ title }) => {
    const lines = rows
      .filter((row) => row.screen === title)
      .map((row) => `| \`${row.key}\` | ${cell(row.fr)} | ${cell(row.ar)} | ${correction(row)} |`);
    return [
      `## ${title}`,
      '',
      '| Repère | Français | Arabe | Correction |',
      '|---|---|---|---|',
      ...lines,
      '',
    ].join('\n');
  });
  return `# Relecture des textes arabes du site

Cette liste réunit les textes arabes des pages Actualités, Transparence et Vérification d’une carte, face au français.
Elle est à relire avant la mise en ligne.

Empreinte actuelle : \`${fingerprint(rows)}\`

## Comment relire

1. Lisez chaque ligne : le texte arabe doit dire la même chose que le français, sans faute.
2. Si un texte est à changer, écrivez le nouveau texte arabe dans la colonne « Correction ». Sinon, laissez-la vide.
3. Gardez tels quels les mots entre doubles accolades, comme \`{{count}}\` ou \`{{name}}\` : le site les remplace par un
   nombre, un nom ou une date.
4. Rendez la liste au club. Une personne du projet reporte vos corrections sur le site et met la liste à jour ; une
   correction reportée disparaît de la colonne.
5. Quand la colonne « Correction » est vide et que tout vous convient, remplissez la partie « Accord » en bas de page, en
   recopiant l’empreinte actuelle. Si un texte change ensuite, l’empreinte change : la liste est à relire de nouveau.

## Points à trancher

- **Noms des mois** : le site écrit « أغسطس » et « سبتمبر ». Faut-il préférer « أغشت » et « شتمبر », en usage en
  Mauritanie ? Le choix vaut pour tout le site.
- **Nombre de dons** : la phrase change selon le nombre (repères \`transparency.donations\`) : \`one\` pour 1, \`two\` pour 2,
  \`few\` pour 3 à 10, \`many\` pour 11 à 99, \`other\` pour 100, 101 et 102. Au-delà, les deux derniers chiffres décident
  (103 suit \`few\`, 111 suit \`many\`). Ces formes sont-elles justes ?
- **Phrase des dons sans bailleur** : elle commence par « و » (« Et… »). Quand aucun bailleur n’est cité au-dessus, faut-il
  une phrase sans « و » ?
- **Fil d’Ariane** (\`news.breadcrumb\`, lu par les lecteurs d’écran) : le site dit « مسار التنقل », la maquette « مسار التصفح ».
  Lequel garder ?

${tables.join('\n')}
## Accord

Remplir seulement quand toutes les corrections sont reportées.

| Relecteur | Date | Accord | Empreinte relue |
|---|---|---|---|
| ${approval.join(' | ')} |
`;
}

/** Vrai si la liste porte les textes et l'empreinte des dictionnaires, quels que soient corrections et accord. */
export function isUpToDate(fr, ar, list) {
  const rows = collect(fr, ar);
  const found = parse(list);
  const texts = (all) => JSON.stringify(all.map((row) => [row.key, row.fr, row.ar]));
  return (
    found.print === fingerprint(rows) &&
    texts(found.rows) ===
      texts(rows.map((row) => ({ key: row.key, fr: cell(row.fr), ar: cell(row.ar) })))
  );
}

function main() {
  const [fr, ar] = ['fr', 'ar'].map((name) =>
    JSON.parse(readFileSync(new URL(`${name}.json`, DICTIONARIES), 'utf8')),
  );
  const previous = existsSync(LIST) ? readFileSync(LIST, 'utf8') : '';
  if (process.argv.includes('--check')) {
    if (!isUpToDate(fr, ar, previous)) {
      throw new Error(`Liste de relecture périmée : lancer « npm run review:ar » (${LIST})`);
    }
    console.log('Liste de relecture à jour.');
    return;
  }
  const keys = new Set(collect(fr, ar).map((row) => row.key));
  for (const row of parse(previous).rows) {
    if (row.correction && !keys.has(row.key)) {
      console.warn(
        `Correction abandonnée, le texte n’existe plus : ${row.key} → ${row.correction}`,
      );
    }
  }
  mkdirSync(dirname(LIST), { recursive: true });
  writeFileSync(LIST, render(fr, ar, previous));
  console.log(`Liste de relecture écrite : ${LIST}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
