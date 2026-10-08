#!/usr/bin/env node
// PreToolUse (Edit|Write|MultiEdit) : bloque l'écriture de secrets et la modification d'une migration Flyway déjà commitée.
// Code de sortie 2 = action refusée ; le message sur stderr est renvoyé à Claude.
import { execFileSync } from 'node:child_process';
import { relative } from 'node:path';

let brut = '';
for await (const morceau of process.stdin) brut += morceau;
const entree = JSON.parse(brut || '{}');
const fichier = entree.tool_input?.file_path ?? '';
const racine = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const chemin = relative(racine, fichier).replaceAll('\\', '/');

const refuser = (raison) => {
  process.stderr.write(`Refusé par .claude/hooks/garde-fichiers.mjs : ${raison}\n`);
  process.exit(2);
};

if (/(^|\/)\.env(\.|$)/.test(chemin) && !chemin.endsWith('.env.example')) {
  refuser(`${chemin} contient des secrets. Modifie plutôt .env.example et demande les valeurs à l'utilisateur.`);
}
if (/\.(pem|key|p12|jks)$/.test(chemin)) {
  refuser(`${chemin} ressemble à une clé ou un certificat.`);
}
if (/^api\/src\/main\/resources\/db\/migration\/V.*\.sql$/.test(chemin)) {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', chemin], { cwd: racine, stdio: 'ignore' });
    refuser(`${chemin} est une migration Flyway déjà commitée : crée une nouvelle migration VNNN__… au lieu de la modifier.`);
  } catch {
    // Pas encore suivie par git : modification autorisée.
  }
}
process.exit(0);
