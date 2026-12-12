// Client minimal de l'API d'administration : session par lien magique (lu dans Mailpit) et jeton CSRF.
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

function keep(cookies, response) {
  for (const line of response.headers.getSetCookie()) {
    const [pair] = line.split(';');
    const i = pair.indexOf('=');
    cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1));
  }
}

export class ApiError extends Error {
  constructor(status, method, path, body) {
    super(`${method} ${path} → ${status} ${typeof body === 'string' ? body : JSON.stringify(body)}`);
    this.status = status;
    this.body = body;
  }
}

export function createClient(base) {
  const cookies = new Map(); // une session par client : plusieurs comptes peuvent être ouverts en même temps

  function headersFor(accept) {
    const headers = { Accept: accept };
    if (cookies.size) headers.Cookie = [...cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    if (cookies.has('XSRF-TOKEN')) headers['X-XSRF-TOKEN'] = decodeURIComponent(cookies.get('XSRF-TOKEN'));
    return headers;
  }

  // Limites de débit de l'API (20 téléversements par minute, SPEC 003) : on attend le délai indiqué puis on réessaie,
  // sans jamais relever la limite elle-même.
  async function call(method, path, options = {}, attempt = 1) {
    try {
      return await once(method, path, options);
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 429 || attempt >= 4) throw e;
      const wait = Math.min(Number(e.retryAfter) || 30, 90);
      console.log(`· limite de débit atteinte : nouvel essai dans ${wait} s`);
      await new Promise((r) => setTimeout(r, wait * 1000));
      return call(method, path, options, attempt + 1);
    }
  }

  async function once(method, path, { json, form } = {}) {
    const headers = headersFor('application/json');
    let body;
    if (json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(json);
    } else if (form) {
      body = form;
    }
    const response = await fetch(base + path, { method, headers, body, redirect: 'manual' });
    keep(cookies, response);
    const text = await response.text();
    let data = text;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      /* corps non JSON */
    }
    if (!response.ok) {
      const error = new ApiError(response.status, method, path, data);
      error.retryAfter = response.headers.get('retry-after');
      throw error;
    }
    return data;
  }

  return {
    get: (path) => call('GET', path),
    post: (path, json) => call('POST', path, { json }),
    put: (path, json) => call('PUT', path, { json }),
    patch: (path, json) => call('PATCH', path, { json }),
    /** Fichier binaire (justificatif, image) : octets bruts, erreur ApiError hors 2xx. */
    bytes: async (path) => {
      const response = await fetch(base + path, { headers: headersFor('*/*'), redirect: 'manual' });
      keep(cookies, response);
      if (!response.ok) throw new ApiError(response.status, 'GET', path, null);
      return Buffer.from(await response.arrayBuffer());
    },
    upload: async (path, file, fields = {}) => {
      const form = new FormData();
      form.set('file', new Blob([await readFile(file)]), basename(file));
      for (const [k, v] of Object.entries(fields)) form.set(k, v);
      return call('POST', path, { form });
    },
  };
}

/** Ouvre une session : mot de passe s'il est fourni, sinon lien de connexion lu dans Mailpit. */
export async function signIn(api, { email, mailpit, password }) {
  await api.get('/api/auth/me').catch(() => {}); // pose le cookie XSRF-TOKEN (401 attendu)
  if (password) return api.post('/api/auth/login', { email, password });
  const since = Date.now() - 2000;
  await api.post('/api/auth/link', { email, reason: 'LOGIN' });
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const list = await (await fetch(`${mailpit}/api/v1/messages?limit=10`)).json();
    for (const m of list.messages ?? []) {
      if (new Date(m.Created).getTime() < since || !m.To.some((t) => t.Address === email)) continue;
      const full = await (await fetch(`${mailpit}/api/v1/message/${m.ID}`)).json();
      const token = /\/login\/link\/([A-Za-z0-9_-]+)/.exec(full.Text + full.HTML)?.[1];
      if (token) return api.post(`/api/auth/link/${token}`);
    }
  }
  throw new Error(`Aucun lien de connexion reçu pour ${email} (Mailpit : ${mailpit}).`);
}
