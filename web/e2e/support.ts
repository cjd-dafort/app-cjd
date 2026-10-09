import { APIRequestContext, Page, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const MAILPIT = process.env['E2E_MAILPIT_URL'] ?? 'http://localhost:8025';

/**
 * Commande psql vers la base de développement. Par défaut, le service `db` de `infra/compose.dev.yml` ; avec une pile
 * lancée autrement, la fournir en entier (ex. `docker exec -i mon-conteneur psql -U cjd -d cjd`).
 */
const PSQL = (process.env['E2E_PSQL'] ?? 'docker compose -f ../infra/compose.dev.yml exec -T db psql -U cjd -d cjd').split(/\s+/);

function sql(requete: string): void {
  // La requête passe par l'entrée standard : aucun problème de guillemets, et aucune donnée saisie par un utilisateur.
  execFileSync(PSQL[0], [...PSQL.slice(1), '-v', 'ON_ERROR_STOP=1', '-q'], { input: requete, stdio: ['pipe', 'ignore', 'inherit'] });
}

/** Exécute une requête et renvoie sa sortie brute (une valeur par ligne, sans en-tête). */
function lireSql(requete: string): string {
  return execFileSync(PSQL[0], [...PSQL.slice(1), '-v', 'ON_ERROR_STOP=1', '-q', '-t', '-A'], {
    input: requete,
    stdio: ['pipe', 'pipe', 'inherit'],
  }).toString().trim();
}

/** Valeur actuelle d'un paramètre du site (`null` si vide). Sert à restaurer la base de développement après un parcours. */
export function lireParametre(cle: string): string | null {
  const valeur = lireSql(`select coalesce(valeur, '<<vide>>') from parametre where cle = '${cle.replace(/'/g, "''")}';`);
  return valeur === '<<vide>>' ? null : valeur;
}

/** Remet un paramètre à une valeur donnée (ou le vide), sans passer par l'API ni par le journal. */
export function ecrireParametre(cle: string, valeur: string | null): void {
  const texte = valeur === null ? 'null' : `'${valeur.replace(/'/g, "''")}'`;
  sql(`update parametre set valeur = ${texte} where cle = '${cle.replace(/'/g, "''")}';`);
}

/** Adresse fictive, unique pour un parcours : les comptes de test se reconnaissent à leur préfixe `e2e-`. */
export function adresseUnique(): string {
  return `e2e-${randomUUID().slice(0, 8)}@exemple.test`;
}

/** Crée un compte actif directement en base (comme l'amorçage du premier administrateur, docs/exploitation.md). */
export function creerCompte(email: string, role: 'ADMIN' | 'EDITEUR', nom: string): void {
  sql(
    `insert into utilisateur (id, email, nom, role, statut, created_at, updated_at)
     values (uuidv7(), '${email}', '${nom.replace(/'/g, "''")}', '${role}', 'ACTIF', now(), now());`,
  );
}

/** Colonnes de l'accroche (SPEC 004) sauvegardées puis restaurées autour d'un parcours. */
const COLONNES_ACCROCHE = [
  'titre_fr', 'titre_ar', 'mot_valeur_fr', 'mot_valeur_ar', 'intro_fr', 'intro_ar', 'bouton1_fr', 'bouton1_ar',
  'bouton2_fr', 'bouton2_ar', 'photo_id', 'brouillon', 'statut', 'version', 'modifie_par', 'modifie_le', 'publie_par',
  'publie_le',
];

/** Instantané JSON de l'accroche, à restaurer après un parcours qui la modifie. */
export function instantaneAccroche(): string {
  return lireSql('select row_to_json(accroche) from accroche where id = 1;');
}

/** Remet l'accroche dans l'état de l'instantané (sans passer par l'API ni par le journal). */
export function restaurerAccroche(instantane: string): void {
  const affectations = COLONNES_ACCROCHE.map((c) => `${c} = r.${c}`).join(', ');
  sql(
    `update accroche set ${affectations} from json_populate_record(null::accroche, '${instantane.replace(/'/g, "''")}') r
     where accroche.id = 1;`,
  );
}

/** Accroche vide et jamais publiée : le site affiche des repères. */
export function reinitialiserAccroche(): void {
  const vides = COLONNES_ACCROCHE.filter((c) => c !== 'statut' && c !== 'version')
    .map((c) => `${c} = null`)
    .join(', ');
  sql(`update accroche set ${vides}, statut = 'BROUILLON', version = 0 where id = 1;`);
}

/** Supprime les comptes `e2e-*` et tout ce qui s'y rattache (sessions, journal, jetons). */
export function nettoyerComptes(): void {
  sql(`
    update accroche set modifie_par = null where modifie_par in (select id from utilisateur where email like 'e2e-%');
    update accroche set publie_par = null where publie_par in (select id from utilisateur where email like 'e2e-%');
    update accroche set photo_id = null, brouillon = null
      where photo_id in (select id from media where televerse_par in (select id from utilisateur where email like 'e2e-%'));
    update parametre set modifie_par = null where modifie_par in (select id from utilisateur where email like 'e2e-%');
    delete from media where televerse_par in (select id from utilisateur where email like 'e2e-%')
      or updated_by in (select id from utilisateur where email like 'e2e-%');
    delete from spring_session where principal_name in (select id::text from utilisateur where email like 'e2e-%');
    delete from journal where utilisateur_id in (select id from utilisateur where email like 'e2e-%');
    delete from utilisateur where email like 'e2e-%';
  `);
}

/** Adresse IP fictive propre à chaque parcours, pour ne pas partager les limites par IP entre les exécutions. */
export function ipFictive(): string {
  return `203.0.113.${1 + Math.floor(Math.random() * 250)}`;
}

/** Attend (au plus 20 s) le dernier e-mail reçu par cette adresse et en renvoie le sujet et le lien du backoffice. */
export async function dernierEmail(requete: APIRequestContext, adresse: string): Promise<{ sujet: string; lien: string }> {
  let derniere = '';
  for (let essai = 0; essai < 40; essai++) {
    const recherche = await requete.get(`${MAILPIT}/api/v1/search`, { params: { query: `to:"${adresse}"` } });
    const { messages } = (await recherche.json()) as { messages: { ID: string; Subject: string }[] };
    if (messages.length > 0) {
      const detail = await requete.get(`${MAILPIT}/api/v1/message/${messages[0].ID}`);
      const { Text } = (await detail.json()) as { Text: string };
      const lien = /https?:\/\/\S+\/connexion\/lien\/\S+/.exec(Text)?.[0];
      if (lien) {
        return { sujet: messages[0].Subject, lien };
      }
      derniere = Text;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Aucun e-mail avec un lien de connexion pour ${adresse} (dernier texte : ${derniere.slice(0, 80)})`);
}

/**
 * Contrôle d'accessibilité WCAG 2.2 AA par axe-core **dans le vrai navigateur** : contrairement aux tests Vitest
 * (jsdom), il calcule les contrastes de couleur.
 */
export async function verifierAccessibilite(page: Page, contexte: string): Promise<void> {
  const source = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf-8');
  await page.evaluate(source);
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: { id: string; impact: string; help: string; nodes: { target: string[] }[] }[] }> } }).axe;
    const resultat = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return resultat.violations.map((v) => `${v.id} (${v.impact}) : ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(' ; ')}`);
  });
  expect(violations, `Accessibilité : ${contexte}`).toEqual([]);
}
