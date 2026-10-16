#!/usr/bin/env node
// PostToolUse (Edit|Write|MultiEdit) : formate le fichier modifié. N'échoue jamais (formatage = confort).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';

let brut = '';
for await (const morceau of process.stdin) brut += morceau;
const fichier = JSON.parse(brut || '{}').tool_input?.file_path ?? '';
const racine = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const chemin = relative(racine, fichier).replaceAll('\\', '/');

try {
  if (chemin.startsWith('web/') && /\.(ts|html|css|scss|json)$/.test(chemin)) {
    const web = join(racine, 'web');
    if (existsSync(join(web, 'node_modules', '.bin'))) {
      execFileSync('npx', ['--no-install', 'prettier', '--write', relative(web, fichier)], { cwd: web, stdio: 'ignore', shell: process.platform === 'win32' });
    }
  } else if (chemin.startsWith('api/') && chemin.endsWith('.java')) {
    const api = join(racine, 'api');
    const mvnw = join(api, process.platform === 'win32' ? 'mvnw.cmd' : 'mvnw');
    if (existsSync(mvnw)) {
      const motif = chemin.slice('api/'.length).replace(/[.]/g, '\\.');
      execFileSync(mvnw, ['-q', 'spotless:apply', `-DspotlessFiles=${motif}`], { cwd: api, stdio: 'ignore', shell: process.platform === 'win32' });
    }
  }
} catch {
  // On ignore : ./mvnw verify et la CI attraperont les écarts de format.
}
process.exit(0);
