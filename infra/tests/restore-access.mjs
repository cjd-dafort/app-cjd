#!/usr/bin/env node
// SPEC 012, SC-003 et US2-2 : après une restauration, les fichiers privés restaurés sont réellement utilisables.
//   node infra/tests/restore-access.mjs <id justificatif> <empreinte sha256 du justificatif> <id photo>
// Variables : CJD_API_URL (https://localhost), CJD_MAILPIT_URL (http://localhost:8025),
// RESTORE_ADMIN / RESTORE_TREASURER / RESTORE_EDITOR (comptes actifs, créés par restore-check.sh).
//  - justificatif de la caisse (SPEC 013) : ADMIN et TREASURER 200, contenu identique à la sauvegarde ; EDITOR 403 ;
//    anonyme 401 ;
//  - photo : un nouveau recadrage est calculé depuis l'original restauré (private/) et ses variantes sont servies.
import { createHash } from 'node:crypto';
import { createClient, signIn, ApiError } from '../../scripts/lib/client.mjs';

const [receiptId, receiptHash, mediaId] = process.argv.slice(2);
if (!receiptId || !receiptHash || !mediaId) {
  console.error('Usage : restore-access.mjs <id justificatif> <empreinte sha256> <id photo>');
  process.exit(1);
}
const base = (process.env.CJD_API_URL ?? 'https://localhost').replace(/\/$/, '');
const mailpit = (process.env.CJD_MAILPIT_URL ?? 'http://localhost:8025').replace(/\/$/, '');
const accounts = {
  ADMIN: process.env.RESTORE_ADMIN ?? 'admin@cjd.local',
  TREASURER: process.env.RESTORE_TREASURER ?? 'tresorerie.restauration@exemple.test',
  EDITOR: process.env.RESTORE_EDITOR ?? 'edition.restauration@exemple.test',
};

let failures = 0;
const check = (label, ok) => {
  console.log(`${ok ? '✓' : '✗'} ${label}`);
  if (!ok) failures++;
};
const read = (client, path) =>
  client.bytes(path).then(
    (bytes) => ({ code: 200, hash: createHash('sha256').update(bytes).digest('hex') }),
    (e) => (e instanceof ApiError ? { code: e.status } : Promise.reject(e)),
  );

// Justificatif : lecture selon le rôle.
const receipt = `/api/admin/cashbook/receipts/${receiptId}`;
const anonymous = createClient(base);
await anonymous.get('/api/auth/me').catch(() => {});
const seen = await read(anonymous, receipt);
check(`justificatif restauré, anonyme → 401 (reçu ${seen.code})`, seen.code === 401);
const sessions = {};
for (const [role, email] of Object.entries(accounts)) {
  sessions[role] = createClient(base);
  await signIn(sessions[role], { email, mailpit });
  const expected = role === 'EDITOR' ? 403 : 200;
  const got = await read(sessions[role], receipt);
  check(`justificatif restauré, ${role} → ${expected} (reçu ${got.code})`, got.code === expected);
  if (expected === 200) check(`justificatif restauré, ${role} : contenu identique à la sauvegarde`, got.hash === receiptHash);
}

// Photo : nouvelle zone (90 % de la largeur, coin haut-début), au ratio de l'emplacement.
const admin = sessions.ADMIN;
const media = await admin.get(`/api/admin/media/${mediaId}`);
const [rw, rh] = media.ratio.split(':').map(Number);
const w = Math.max(32, Math.floor((media.crop?.w ?? media.width) * 0.9));
const zone = { x: 0, y: 0, w, h: Math.round((w * rh) / rw) };
try {
  const cropped = await admin.patch(`/api/admin/media/${mediaId}`, { version: media.version, crop: zone });
  check(`photo recadrée depuis l'original restauré (révision ${media.revision} → ${cropped.revision})`,
    cropped.revision > media.revision && cropped.crop?.w === zone.w);
  let served = 0;
  for (const variant of cropped.variants ?? []) {
    const response = await fetch(new URL(variant.url, base));
    if (response.ok) served++;
  }
  check(`variantes du nouveau recadrage servies (${served}/${cropped.variants?.length ?? 0})`,
    served > 0 && served === cropped.variants.length);
} catch (e) {
  check(`photo recadrée depuis l'original restauré (${e.message})`, false);
}

process.exit(failures > 0 ? 1 : 0);
