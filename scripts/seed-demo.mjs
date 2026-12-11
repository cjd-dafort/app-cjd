#!/usr/bin/env node
// Charge le contenu de la maquette dans un environnement de développement ou de recette (spec 020).
//
//   node scripts/seed-demo.mjs                       # API locale http://localhost:8080
//   CJD_API_URL=http://localhost:8090 node scripts/seed-demo.mjs
//
// Variables : CJD_API_URL, CJD_MAILPIT_URL (http://localhost:8025), CJD_SEED_EMAIL (admin@cjd.local),
// CJD_SEED_PASSWORD (connexion par mot de passe au lieu du lien Mailpit),
// CJD_SEED_FORBIDDEN_HOSTS (domaines refusés, séparés par des virgules). Rejouable ; jamais en production.
import { fileURLToPath } from 'node:url';
import { createClient, signIn, ApiError } from './lib/client.mjs';
import * as d from './demo/data.mjs';

const apiUrl = (process.env.CJD_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const mailpit = (process.env.CJD_MAILPIT_URL ?? 'http://localhost:8025').replace(/\/$/, '');
const email = process.env.CJD_SEED_EMAIL ?? 'admin@cjd.local';

// FR-005 : aucune donnée de démonstration en production.
const forbidden = (process.env.CJD_SEED_FORBIDDEN_HOSTS ?? '').split(',').map((h) => h.trim()).filter(Boolean);
const host = new URL(apiUrl).hostname;
if (process.env.CJD_ENV === 'production' || forbidden.includes(host)) {
  console.error(`Refus : ${host} est un environnement de production. Aucune donnée de démonstration n'y est chargée.`);
  process.exit(1);
}

const api = createClient(apiUrl);
const file = (name) => fileURLToPath(new URL(name, d.IMAGES));
const log = (...a) => console.log('·', ...a);
const bi = (t) => ({ fr: t.fr, ar: t.ar });

/** Réutilise le média déjà en place s'il porte le même nom d'origine, sinon le téléverse (FR-002). */
async function ensureMedia(slot, name, { altFr, altAr } = {}, currentId = null) {
  let media = null;
  if (currentId) media = await api.get(`/api/admin/media/${currentId}`).catch(() => null);
  if (!media || media.originalName !== name) media = await api.upload('/api/admin/media', file(name), { slot });
  if ((altFr ?? null) !== media.altFr || (altAr ?? null) !== media.altAr) {
    media = await api.patch(`/api/admin/media/${media.id}`, { version: media.version, altFr: altFr ?? null, altAr: altAr ?? null });
  }
  return media.id;
}

/** Publie ; un contenu déjà publié et inchangé répond 409 « Rien à publier » : c'est le cas normal d'un second passage. */
async function publish(path, version) {
  try {
    await api.post(path, { version });
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 409 && e.body?.title === 'Rien à publier')) throw e;
  }
}

async function settings() {
  const summary = await api.get('/api/admin/settings');
  const current = Object.fromEntries(summary.groups.flatMap((g) => g.settings.map((s) => [s.key, s])));
  await api.put('/api/admin/settings', { values: d.settings });
  if (!current.logo?.value) await api.upload('/api/admin/settings/logo', file(d.logo));
  log('paramètres');
}

async function hero() {
  const cur = await api.get('/api/admin/hero');
  const photoId = await ensureMedia('HERO', d.hero.photo.file, d.hero.photo, cur.working.photoId);
  const saved = await api.put('/api/admin/hero', {
    version: cur.version,
    title: bi(d.hero.title),
    highlightedWord: bi(d.hero.highlightedWord),
    intro: bi(d.hero.intro),
    button1: bi(d.hero.button1),
    button2: bi(d.hero.button2),
    photoId,
  });
  await publish('/api/admin/hero/publish', saved.version);
  log('accroche publiée');
}

async function findings() {
  const cur = await api.get('/api/admin/findings');
  const saved = await api.put('/api/admin/findings', {
    version: cur.version,
    title: bi(d.findings.title),
    explanation: bi(d.findings.explanation),
    keyFigures: d.findings.keyFigures,
    examResults: d.findings.examResults,
  });
  await publish('/api/admin/findings/publish', saved.version);
  log('constat publié');
}

async function actions() {
  const list = await api.get('/api/admin/actions');
  const byTitle = new Map();
  for (const a of list.actions) {
    const full = await api.get(`/api/admin/actions/${a.id}`);
    byTitle.set(full.working.title.fr, full);
  }
  // Les actions en vedette sont publiées en dernier : une vedette remplace celle de la même année (R-08).
  for (const a of [...d.actions].sort((x, y) => Number(x.featured) - Number(y.featured))) {
    const existing = byTitle.get(a.title.fr);
    const photoId = await ensureMedia('ACTION', a.photo.file, a.photo, existing?.working.photoId);
    const input = {
      version: existing?.version,
      photoId,
      date: a.date,
      schoolYear: a.schoolYear,
      place: bi(a.place),
      title: bi(a.title),
      description: bi(a.description),
      shortNote: a.shortNote ? bi(a.shortNote) : { fr: null, ar: null },
      featured: a.featured,
      results: a.results.map((r) => ({ admitted: r.admitted, total: r.total, label: bi(r.label) })),
    };
    const saved = existing
      ? await api.put(`/api/admin/actions/${existing.id}`, input)
      : await api.post('/api/admin/actions', input);
    await publish(`/api/admin/actions/${saved.id}/publish`, saved.version);
    log('action publiée :', a.title.fr);
  }
}

/** Actualités (SPEC 010), de la plus ancienne à la plus récente ; retrouvées par leur titre français. */
async function news() {
  const list = await api.get('/api/admin/news');
  const byTitle = new Map(list.map((n) => [n.working.title.fr, n]));
  for (const n of d.news) {
    const existing = byTitle.get(n.title.fr);
    const coverId = await ensureMedia('NEWS', n.cover.file, n.cover, existing?.working.coverId);
    const input = { version: existing?.version, coverId, displayDate: n.displayDate, title: bi(n.title), summary: bi(n.summary), body: bi(n.body) };
    const saved = existing ? await api.put(`/api/admin/news/${existing.id}`, input) : await api.post('/api/admin/news', input);
    await publish(`/api/admin/news/${saved.id}/publish`, saved.version);
    log('actualité publiée :', n.title.fr);
  }
}

async function about() {
  const cur = await api.get('/api/admin/about');
  await api.put('/api/admin/about', {
    version: cur.version,
    title: bi(d.about.title),
    presentation: bi(d.about.presentation),
    vision: bi(d.about.vision),
    actionArea: bi(d.about.actionArea),
    missions: d.about.missions.map((m) => ({ label: bi(m) })),
  });
  log('« Qui sommes-nous »');
}

async function team() {
  const existing = new Map((await api.get('/api/admin/board-members')).map((m) => [m.name, m]));
  const ids = [];
  for (const m of d.members) {
    const cur = existing.get(m.name);
    const portraitId = await ensureMedia('PORTRAIT', m.photo, { altFr: `Portrait de ${m.name}`, altAr: `صورة ${m.name}` }, cur?.portraitId);
    const input = { version: cur?.version, name: m.name, role: bi(m.role), portraitId };
    const saved = cur ? await api.put(`/api/admin/board-members/${cur.id}`, input) : await api.post('/api/admin/board-members', input);
    ids.push(saved.id);
  }
  // Les membres déjà présents mais absents de la maquette gardent leur place, après les six du bureau.
  const others = [...existing.values()].filter((m) => !d.members.some((x) => x.name === m.name)).map((m) => m.id);
  await api.put('/api/admin/board-members/order', { ids: [...ids, ...others] });
  log('bureau :', ids.length, 'membres');
}

async function partners() {
  const existing = new Map((await api.get('/api/admin/partners')).map((p) => [p.name, p]));
  const ids = [];
  for (const p of d.partners) {
    const cur = existing.get(p.name);
    const logoId = await ensureMedia('PARTNER_LOGO', p.logo, { altFr: `Logo ${p.name}`, altAr: `شعار ${p.name}` }, cur?.logoId);
    const input = { version: cur?.version, name: p.name, logoId, link: null, visible: true };
    const saved = cur ? await api.put(`/api/admin/partners/${cur.id}`, input) : await api.post('/api/admin/partners', input);
    ids.push(saved.id);
  }
  const others = [...existing.values()].filter((p) => !d.partners.some((x) => x.name === p.name)).map((p) => p.id);
  await api.put('/api/admin/partners/order', { ids: [...ids, ...others] });
  log('partenaires :', ids.length);
}

async function audiences() {
  for (const a of await api.get('/api/admin/audiences')) {
    const v = d.audiences[a.key];
    if (v) await api.put(`/api/admin/audiences/${a.key}`, { version: a.version, title: bi(v.title), text: bi(v.text) });
  }
  log('textes « Devenir partenaire »');
}

async function messages() {
  const page = await api.get('/api/admin/messages');
  if (JSON.stringify(page).includes('[TEST]')) return log('messages de test déjà présents');
  for (const m of d.messages) await api.post('/api/public/messages', { ...m, website: '' });
  log('messages de test :', d.messages.length);
}

/**
 * Membres et cotisations (SPEC 014) : trois membres fictifs (« [DÉMO] », numéros 2000000X visiblement factices), une
 * catégorie chacun, un barème mensuel de démonstration si l'exercice n'en a pas, un paiement partiel et un paiement de
 * quatre mois. Rejouable : rien n'est recréé.
 */
async function members() {
  const existing = await api.get('/api/admin/members');
  if (existing.some((m) => m.name.startsWith('[DÉMO]'))) return log('membres de démonstration déjà présents');
  const today = new Date();
  const year = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
  const iso = today.toISOString().slice(0, 10);
  const scale = await api.get(`/api/admin/dues/scales/${year}`).catch(() => null);
  if (!scale) await api.put(`/api/admin/dues/scales/${year}`, { amount: 500, graceDays: 30 });
  const created = [];
  const demo = [
    ['[DÉMO] Membre fictif A', 'STUDENT'],
    ['[DÉMO] Membre fictif B', 'ACTIVE_MEMBER'],
    ['[DÉMO] Membre fictif C', 'BOARD'],
  ];
  for (const [i, [name, category]] of demo.entries()) {
    created.push(
      await api.post('/api/admin/members', { name, phone: `2000000${i + 1}`, joinedOn: iso, category, confirmedWarnings: [] }),
    );
  }
  const accounts = (await api.get('/api/admin/cashbook/accounts')).accounts.filter((a) => a.active);
  if (accounts.length > 0) {
    // A : un mois et demi payé (partiel) ; C : quatre mois payés.
    await api.post(`/api/admin/dues/${created[0].id}/${year}/payments`, { amount: 700, paidOn: iso, accountId: accounts[0].id });
    await api.post(`/api/admin/dues/${created[2].id}/${year}/payments`, { amount: 2000, paidOn: iso, accountId: accounts[0].id });
  }
  log('membres et cotisations de démonstration');
}

/**
 * Caisse (SPEC 013) : deux comptes et quelques opérations visiblement fictives (« [DÉMO] »). Rejouable : rien n'est
 * ajouté si les comptes de démonstration existent déjà (une opération ne se supprime jamais).
 */
async function cashbook() {
  const overview = await api.get('/api/admin/cashbook/accounts');
  if (overview.accounts.some((a) => a.name.startsWith('[DÉMO]'))) return log('caisse de démonstration déjà présente');
  const cash = await api.post('/api/admin/cashbook/accounts', { name: '[DÉMO] Espèces', type: 'CASH', openingBalance: 10000 });
  const mobile = await api.post('/api/admin/cashbook/accounts', { name: '[DÉMO] Bankily', type: 'BANKILY', openingBalance: 0 });
  const categories = await api.get('/api/admin/cashbook/categories');
  const pick = (direction) => categories.find((c) => c.direction === direction && c.selectable).id;
  const today = new Date().toISOString().slice(0, 10);
  const base = { date: today, confirmedWarnings: ['DUPLICATE', 'NEGATIVE_BALANCE'] };
  await api.post('/api/admin/cashbook/transactions', {
    ...base, type: 'INCOME', amount: 2500, accountId: mobile.id, categoryId: pick('INCOME'), label: '[DÉMO] Don fictif',
  });
  await api.post('/api/admin/cashbook/transactions', {
    ...base, type: 'TRANSFER', amount: 1000, accountId: mobile.id, targetAccountId: cash.id, label: '[DÉMO] Retrait fictif',
  });
  // Dépense avec justificatif : saisie par l'administrateur de démonstration, elle attend un autre administrateur.
  const receipt = await api.upload('/api/admin/cashbook/receipts', file(d.logo));
  await api.post('/api/admin/cashbook/transactions', {
    ...base, type: 'EXPENSE', amount: 1500, accountId: cash.id, categoryId: pick('EXPENSE'),
    label: '[DÉMO] Fournitures fictives', payee: '[DÉMO] Fournisseur fictif', receiptId: receipt.id,
  });
  log('caisse : 2 comptes, 3 opérations');
}

/**
 * Rapports et transparence (SPEC 015) : deux subventions fictives « [DÉMO] » (l'une liée au premier partenaire visible,
 * l'autre sans partenaire), une recette rattachée à chacune, et une synthèse publiée de l'exercice précédent (textes
 * arabes laissés vides : la section reste masquée en arabe, repère [À CONFIRMER] dans l'éditeur). Rejouable : rien
 * n'est recréé si les subventions de démonstration existent.
 */
async function reports() {
  const grants = await api.get('/api/admin/grants');
  if (grants.some((g) => g.funder.startsWith('[DÉMO]'))) return log('subventions de démonstration déjà présentes');
  const accounts = (await api.get('/api/admin/cashbook/accounts')).accounts.filter((a) => a.active && a.name.startsWith('[DÉMO]'));
  if (accounts.length === 0) return log('pas de compte de démonstration : rapports ignorés');
  const today = new Date();
  const year = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
  const partner = (await api.get('/api/admin/partners')).find((p) => p.visible);
  const GRANT_INCOME = '00000000-0000-7013-8000-000000000003'; // catégorie « Subvention »
  const base = { confirmedWarnings: ['DUPLICATE', 'NEGATIVE_BALANCE'], accountId: accounts[0].id, categoryId: GRANT_INCOME };
  const demo = [
    { funder: '[DÉMO] Bailleur fictif A', title: '[DÉMO] Cours du bac', amount: 50000, partnerId: partner?.id ?? null, start: year - 1 },
    { funder: '[DÉMO] Bailleur fictif B', title: '[DÉMO] Fournitures', amount: 20000, partnerId: null, start: year },
  ];
  for (const g of demo) {
    const grant = await api.post('/api/admin/grants', {
      funder: g.funder, title: g.title, grantedAmount: g.amount, partnerId: g.partnerId,
      startDate: `${g.start}-09-01`, endDate: `${g.start + 1}-08-31`, agreementReference: null, actionId: null,
    });
    // Versement fictif daté dans l'exercice de la subvention (au plus tard aujourd'hui).
    const date = g.start === year ? today.toISOString().slice(0, 10) : `${g.start + 1}-06-15`;
    const income = await api.post('/api/admin/cashbook/transactions', {
      ...base, date, type: 'INCOME', amount: Math.round(g.amount / 2), label: `[DÉMO] Versement ${g.title}`,
    });
    await api.put(`/api/admin/allocations/${income.id}`, { grantId: grant.id, actionId: null, version: null });
  }
  // Synthèse de l'exercice précédent : brouillon pré-rempli, publié tel quel (français seulement).
  const editor = await api.get(`/api/admin/transparency/${year - 1}`);
  if (!editor.status.publishedAt) {
    await api.post(`/api/admin/transparency/${year - 1}/publish`, { version: editor.draft.version });
  }
  log('rapports : 2 subventions, 2 versements rattachés, synthèse', `${year - 1}-${year}`, 'publiée en français');
}

console.log(`Chargement des données de démonstration → ${apiUrl} (connexion : ${email})`);
try {
  await signIn(api, { email, mailpit, password: process.env.CJD_SEED_PASSWORD });
  await settings();
  await hero();
  await findings();
  await actions();
  await news();
  await about();
  await team();
  await partners();
  await audiences();
  await messages();
  await cashbook();
  await members();
  await reports();
  console.log('Terminé. Restent à confirmer : numéros Bankily et Masrvi, bénéficiaire, e-mail de réception des messages, textes arabes de la synthèse de transparence.');
} catch (e) {
  console.error(e instanceof ApiError ? e.message : e);
  process.exit(1);
}
