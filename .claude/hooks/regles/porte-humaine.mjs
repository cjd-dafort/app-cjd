// Portes humaines H1 et H2 (ADR-0010, lot 2).
// H1 : rien d'autre que spec.md (et checklists/) n'est écrit dans specs/NNN-*/ tant que spec.md n'a pas « Validé: ».
// H2 : rien n'est écrit dans api/, web/, infra/ sur une branche NNN-* tant que plan.md n'a pas « Validé: ».
// Le marqueur est écrit par l'humain : une session ne peut pas l'ajouter.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const MARKER = /^Validé\s*:\s*\S+/m;

// Specs livrées avant les portes : non soumises (liste figée, ne pas l'étendre).
export const EXEMPT = new Set([
  '001-auth-utilisateurs', '002-parametres-site', '003-gestion-medias', '004-page-accueil',
  '005-constat-resultats', '006-actions', '007-bureau-partenaires', '008-site-public',
  '009-contact-messagerie', '010-actualites', '011-tableau-de-bord', '012-deploiement-exploitation',
  '013-caisse', '014-membres-cotisations', '015-rapports-transparence', '016-coque-backoffice',
  '017-parite-desktop-ecrans', '018-pwa-backoffice', '019-qualite-multi-formats', '020-donnees-demo',
  '021-cartes-membre', '022-cotisation-mensuelle', '023-consignes-unifiees', '024-deploiement-recette',
  '025-donnees-demo-flyway',
]);

const SPEC_FILE = /^specs\/([^/]+)\/(.+)$/;
const CODE_FILE = /^(api|web|infra)\//;

const read = (root, p) => {
  const f = join(root, p);
  return existsSync(f) ? readFileSync(f, 'utf8') : '';
};
const validated = (root, p) => MARKER.test(read(root, p));

function currentBranch(root) {
  try {
    return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

export default {
  id: 'porte-humaine',
  ruleFile: 'qualite-revues.md',
  protective: true,
  applies: (path) => SPEC_FILE.test(path) || CODE_FILE.test(path),
  check: ({ path, root, texts = [] }) => {
    const block = [];
    const m = path.match(SPEC_FILE);
    if (m) {
      const [, dir, file] = m;
      if (EXEMPT.has(dir)) return {};
      // Marqueur ajouté par la session : refusé.
      if ((file === 'spec.md' || file === 'plan.md') && texts.some((t) => MARKER.test(t)) && !validated(root, path)) {
        block.push({
          excerpt: `ajout de « Validé: » dans ${path}`,
          fix: "seul l'humain écrit le marqueur de validation ; s'arrêter et demander la relecture",
        });
        return { block };
      }
      // H1 : tout artefact après la spec exige spec.md validé.
      if (file !== 'spec.md' && !file.startsWith('checklists/') && !validated(root, `specs/${dir}/spec.md`)) {
        block.push({
          excerpt: `porte H1 : specs/${dir}/spec.md n'est pas validé`,
          fix: "s'arrêter après clarify ; l'humain ajoute « Validé: <date> » en tête de spec.md",
        });
      }
      return { block };
    }
    // H2 : implémentation sur une branche de spec.
    const branch = currentBranch(root);
    if (!/^\d{3}/.test(branch) || EXEMPT.has(branch) || !existsSync(join(root, 'specs', branch))) return {};
    if (!validated(root, `specs/${branch}/plan.md`)) {
      block.push({
        excerpt: `porte H2 : specs/${branch}/plan.md n'est pas validé`,
        fix: "s'arrêter après analyze ; l'humain ajoute « Validé: <date> » en tête de plan.md",
      });
    }
    return { block };
  },
};
