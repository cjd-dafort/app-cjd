// Portes humaines H1 et H2 (ADR-0010, lots 2 et 6), sur les écritures Edit/Write/MultiEdit.
// H1 : rien d'autre que spec.md (et checklists/) n'est écrit dans specs/<spec>/ tant que H1 n'est pas ouverte.
// H2 : rien n'est écrit dans api/, web/, infra/ pour la spec en cours tant que H1 et H2 ne sont pas ouvertes.
// Une porte est ouverte par scripts/usine/valider.sh (registre hors worktree + empreinte du fichier relu) :
// voir ./validations.mjs. Les commandes Bash sont contrôlées par ../garde-bash.mjs.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { currentBranch, gateOpen, usineSpec } from './validations.mjs';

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
// Outillage des portes : intouchable depuis un worktree d'usine ; le registre, intouchable partout.
export const GUARD_FILE = /^(\.claude\/(hooks\/|settings[^/]*\.json$)|scripts\/usine\/|\.specify\/usine\/|\.usine\/)/;
export const REGISTRY = /usine-validations$/;
const HOW = (gate, spec) => `s'arrêter ; l'humain relit puis lance « scripts/usine/valider.sh ${spec} ${gate} » dans son terminal`;

/** Spec dont dépend le code écrit : celle du worktree d'usine, sinon celle de la branche. */
export function codeSpec(root) {
  const branch = currentBranch(root);
  const fromEnv = usineSpec(root);
  if (fromEnv) return { spec: fromEnv, wrongBranch: branch !== fromEnv ? branch : null };
  if (/^\d{3}/.test(branch) && !EXEMPT.has(branch) && existsSync(join(root, 'specs', branch))) return { spec: branch };
  return { spec: null };
}

/** Raison du refus d'écrire du code pour la spec en cours, ou null. */
export function codeBlocked(root) {
  const { spec, wrongBranch } = codeSpec(root);
  if (!spec) return null;
  if (wrongBranch) return { excerpt: `worktree de ${spec} sur la branche ${wrongBranch}`, fix: `revenir sur la branche ${spec}` };
  for (const gate of ['H1', 'H2']) {
    if (!gateOpen(root, spec, gate)) return { excerpt: `porte ${gate} fermée pour ${spec}`, fix: HOW(gate, spec) };
  }
  return null;
}

/** Raison du refus d'écrire l'outillage des portes, ou null. */
export function guardBlocked(root, path) {
  if (REGISTRY.test(path)) return { excerpt: 'registre des validations', fix: "seul scripts/usine/valider.sh, lancé par l'humain, l'écrit" };
  if (usineSpec(root) && GUARD_FILE.test(path)) {
    return { excerpt: `${path} : outillage de l'usine`, fix: "ne pas modifier l'outillage depuis une session de spec ; le signaler à l'humain" };
  }
  return null;
}

/** Raison du refus d'écrire specs/<dir>/<file>, ou null. */
export function specBlocked(root, dir, file) {
  if (EXEMPT.has(dir) || file === 'spec.md' || file.startsWith('checklists/')) return null;
  if (!gateOpen(root, dir, 'H1')) return { excerpt: `porte H1 fermée : specs/${dir}/spec.md non validé (ou modifié depuis)`, fix: HOW('H1', dir) };
  return null;
}

export default {
  id: 'porte-humaine',
  ruleFile: 'qualite-revues.md',
  protective: true,
  applies: (path) => SPEC_FILE.test(path) || CODE_FILE.test(path) || GUARD_FILE.test(path) || REGISTRY.test(path),
  check: ({ path, root }) => {
    const guard = guardBlocked(root, path);
    if (guard) return { block: [guard] };
    const m = path.match(SPEC_FILE);
    const v = m ? specBlocked(root, m[1], m[2]) : CODE_FILE.test(path) ? codeBlocked(root) : null;
    return { block: v ? [v] : [] };
  },
};
