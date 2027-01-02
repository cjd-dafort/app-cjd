import { APIRequestContext, Locator, Page, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

/** Formats de référence (constitution II, spec 019) : même priorité, acceptés ensemble. */
export const FORMATS = {
  mobile: { width: 390, height: 844, touch: true },
  desktop: { width: 1440, height: 900, touch: false },
} as const;

/** Largeurs balayées pour NFR-07 (aucun défilement horizontal de 360 à 1920 px). */
export const WIDTHS = [360, 390, 768, 1024, 1440, 1920] as const;

/** Site public (SSR), qui joint la même API que le backoffice. */
export const SITE_URL = process.env['E2E_SITE_URL'] ?? 'http://localhost:4200';

const MAILPIT = process.env['E2E_MAILPIT_URL'] ?? 'http://localhost:8025';

/**
 * Commande psql vers la base de développement. Par défaut, le service `db` de `infra/compose.dev.yml` ; avec une pile
 * lancée autrement, la fournir en entier (ex. `docker exec -i mon-conteneur psql -U cjd -d cjd`).
 */
const PSQL = (
  process.env['E2E_PSQL'] ??
  'docker compose -f ../infra/compose.dev.yml exec -T db psql -U cjd -d cjd'
).split(/\s+/);

function sql(httpRequest: string): void {
  // La requête passe par l'entrée standard : aucun problème de guillemets, et aucune donnée saisie par un utilisateur.
  execFileSync(PSQL[0], [...PSQL.slice(1), '-v', 'ON_ERROR_STOP=1', '-q'], {
    input: httpRequest,
    stdio: ['pipe', 'ignore', 'inherit'],
  });
}

/** Exécute une requête et renvoie sa sortie brute (une valeur par ligne, sans en-tête). */
function readSql(httpRequest: string): string {
  return execFileSync(PSQL[0], [...PSQL.slice(1), '-v', 'ON_ERROR_STOP=1', '-q', '-t', '-A'], {
    input: httpRequest,
    stdio: ['pipe', 'pipe', 'inherit'],
  })
    .toString()
    .trim();
}

/** Valeur actuelle d'un paramètre du site (`null` si vide). Sert à restaurer la base de développement après un parcours. */
export function readSetting(key: string): string | null {
  const value = readSql(
    `select coalesce(value, '<<vide>>') from setting where key = '${key.replace(/'/g, "''")}';`,
  );
  return value === '<<vide>>' ? null : value;
}

/** Remet un paramètre à une valeur donnée (ou le vide), sans passer par l'API ni par le journal. */
export function writeSetting(key: string, value: string | null): void {
  const text = value === null ? 'null' : `'${value.replace(/'/g, "''")}'`;
  sql(`update setting set value = ${text} where key = '${key.replace(/'/g, "''")}';`);
}

/**
 * Suit un lien. Sans JavaScript, au clavier : le serveur de développement affiche alors le bloc `<noscript>` comme un
 * texte très large, qui peut gêner le pointeur (défaut antérieur de `index.html`, voir research 008.1, R-12).
 */
export async function follow(link: Locator, javaScript: boolean): Promise<void> {
  if (javaScript) {
    await link.click();
  } else {
    await link.press('Enter');
  }
}

/** Retarde les réponses d'une adresse : connexion lente (SPEC 029). */
export async function slowDown(page: Page, url: RegExp, delay: number): Promise<void> {
  await page.route(url, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, delay));
    // La page a pu être quittée pendant l'attente.
    await route.continue().catch(() => undefined);
  });
}

/** Adresse fictive, unique pour un parcours : les comptes de test se reconnaissent à leur préfixe `e2e-`. */
export function addressUnique(): string {
  return `e2e-${randomUUID().slice(0, 8)}@exemple.test`;
}

/** Crée un compte actif directement en base (comme l'amorçage du premier administrateur, docs/exploitation.md). */
export function createAccount(
  email: string,
  role: 'ADMIN' | 'EDITOR' | 'TREASURER',
  name: string,
): void {
  sql(
    `insert into users (id, email, name, role, status, created_at, updated_at)
     values (uuidv7(), '${email}', '${name.replace(/'/g, "''")}', '${role}', 'ACTIVE', now(), now());`,
  );
}

/** Une activité du journal (SPEC 011.1) à inscrire directement en base. */
export interface SeededActivity {
  action: string;
  detail: string;
  changes?: { field: string | null; from: string | null; to: string | null; masked: boolean }[];
  /** Ancienneté en jours (0 par défaut). */
  daysAgo?: number;
}

/**
 * Inscrit des activités au nom d'un compte de test, qui est créé ; `cleanAccounts` retire le tout. Rend l'identifiant
 * du compte.
 */
export function seedActivities(name: string, activities: SeededActivity[]): string {
  const email = addressUnique();
  createAccount(email, 'EDITOR', name);
  const quote = (text: string) => `'${text.replace(/'/g, "''")}'`;
  const rows = activities.map(
    (a) =>
      `((select id from users where email = '${email}'), ${quote(a.action)}, 'E2E', '1', ${quote(a.detail)},
        ${quote(a.detail)}, ${a.changes ? `${quote(JSON.stringify(a.changes))}::jsonb` : 'null'},
        now() - interval '${a.daysAgo ?? 0} days')`,
  );
  if (rows.length) {
    sql(`insert into audit_log (user_id, action, content_type, content_id, label, detail, changes, created_at)
         values ${rows.join(',')};`);
  }
  return readSql(`select id from users where email = '${email}';`);
}

/** Colonnes de l'accroche (SPEC 004) sauvegardées puis restaurées autour d'un parcours. */
const COLUMNS_HERO = [
  'title_fr',
  'title_ar',
  'highlighted_word_fr',
  'highlighted_word_ar',
  'intro_fr',
  'intro_ar',
  'button1_fr',
  'button1_ar',
  'button2_fr',
  'button2_ar',
  'photo_id',
  'draft',
  'status',
  'version',
  'updated_by',
  'updated_at',
  'published_by',
  'published_at',
];

/** Instantané JSON de l'accroche, à restaurer après un parcours qui la modifie. */
export function instantHero(): string {
  return readSql('select row_to_json(hero) from hero where id = 1;');
}

/** Remet l'accroche dans l'état de l'instantané (sans passer par l'API ni par le journal). */
export function restoreHero(instant: string): void {
  const assignments = COLUMNS_HERO.map((c) => `${c} = r.${c}`).join(', ');
  sql(
    `update hero set ${assignments} from json_populate_record(null::hero, '${instant.replace(/'/g, "''")}') r
     where hero.id = 1;`,
  );
}

/** Accroche vide et jamais publiée : le site affiche des repères. */
export function resetHero(): void {
  const empty = COLUMNS_HERO.filter((c) => c !== 'status' && c !== 'version')
    .map((c) => `${c} = null`)
    .join(', ');
  sql(`update hero set ${empty}, status = 'DRAFT', version = 0 where id = 1;`);
}

/** « Qui sommes-nous » (SPEC 008) vide et ses missions supprimées : à appeler AVANT `cleanAccounts` (clé étrangère vers `users`). */
export function resetAbout(): void {
  sql(
    `delete from about_mission;
     update about set title_fr = null, title_ar = null, presentation_fr = null, presentation_ar = null,
       vision_fr = null, vision_ar = null, action_area_fr = null, action_area_ar = null, version = 0,
       updated_by = null, updated_at = null where id = 1;`,
  );
}

/** Supprime les messages de test (ceux dont le nom commence par « E2E ») : à appeler après les parcours de messagerie. */
export function resetMessages(): void {
  sql(`delete from message where name like 'E2E %';`);
}

/**
 * Attend (au plus 20 s) un e-mail reçu par cette adresse dont le texte contient `contains`, et en renvoie le texte et
 * le sujet (messagerie, SPEC 009 : copie d'un message du formulaire).
 */
export async function waitForMail(
  httpRequest: APIRequestContext,
  address: string,
  contains: string,
): Promise<{ subject: string; text: string }> {
  for (let trial = 0; trial < 40; trial++) {
    const search = await httpRequest.get(`${MAILPIT}/api/v1/search`, {
      params: { query: `to:"${address}"` },
    });
    const { messages } = (await search.json()) as { messages: { ID: string; Subject: string }[] };
    for (const message of messages) {
      const detail = await httpRequest.get(`${MAILPIT}/api/v1/message/${message.ID}`);
      const { Text } = (await detail.json()) as { Text: string };
      if (Text.includes(contains)) {
        return { subject: message.Subject, text: Text };
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Aucun e-mail pour ${address} contenant « ${contains} »`);
}

/** Colonnes du constat (SPEC 005) sauvegardées puis restaurées autour d'un parcours. */
const COLUMNS_FINDINGS = [
  'title_fr',
  'title_ar',
  'explanation_fr',
  'explanation_ar',
  'key_figures',
  'exam_results',
  'draft',
  'status',
  'version',
  'updated_by',
  'updated_at',
  'published_by',
  'published_at',
];

/** Instantané JSON du constat, à restaurer après un parcours qui le modifie. */
export function instantFindings(): string {
  return readSql('select row_to_json(findings) from findings where id = 1;');
}

/** Remet le constat dans l'état de l'instantané (sans passer par l'API ni par le journal). */
export function restoreFindings(instant: string): void {
  const assignments = COLUMNS_FINDINGS.map((c) => `${c} = r.${c}`).join(', ');
  sql(
    `update findings set ${assignments} from json_populate_record(null::findings, '${instant.replace(/'/g, "''")}') r
     where findings.id = 1;`,
  );
}

/** Constat vide et jamais publié : le site affiche des repères. */
export function resetFindings(): void {
  sql(`update findings set title_fr = null, title_ar = null, explanation_fr = null, explanation_ar = null,
       key_figures = '[]'::jsonb, exam_results = '[]'::jsonb, draft = null, status = 'DRAFT', version = 0,
       updated_by = null, updated_at = null, published_by = null, published_at = null where id = 1;`);
}

/**
 * Caisse (SPEC 013) : les opérations ne se suppriment jamais, même en base de développement. Les comptes de caisse
 * « E2E … » sont seulement désactivés : ils ne comptent plus dans le total.
 */
/** Une opération de caisse existante (la plus récente), pour mesurer son détail ; `null` si la caisse est vide. */
export function latestCashTransaction(): string | null {
  return readSql('select id from cash_transaction order by created_at desc limit 1;') || null;
}

/** Barème de l'exercice (montant;délai;montants par catégorie), à restaurer après un parcours ; `null` sans barème. */
export function readDueScale(year: number): string | null {
  return (
    readSql(
      `select s.amount || ';' || s.grace_days || ';' || coalesce((select string_agg(a.category || '=' || a.amount, ',') from due_scale_amount a where a.fiscal_year = s.fiscal_year), '') from due_scale s where s.fiscal_year = ${year};`,
    ) || null
  );
}

export function restoreDueScale(year: number, saved: string | null): void {
  sql(`delete from due_scale_amount where fiscal_year = ${year};`);
  if (saved === null) {
    sql(`delete from due_scale where fiscal_year = ${year};`);
    return;
  }
  const [amount, graceDays, amounts] = saved.split(';');
  // Base neuve (un lot de CI peut commencer par ce parcours) : le barème exige un auteur.
  sql(`
    insert into users (id, email, name, role, status, created_at, updated_at)
      select uuidv7(), 'bareme@exemple.test', 'Auteur de barème (test)', 'EDITOR', 'DISABLED', now(), now()
      where not exists (select 1 from users);
    insert into due_scale (fiscal_year, amount, grace_days, updated_by, updated_at, version)
      select ${year}, ${Number(amount)}, ${Number(graceDays)}, (select id from users limit 1), now(), 0
      on conflict (fiscal_year) do update set amount = excluded.amount, grace_days = excluded.grace_days;
  `);
  for (const entry of amounts.split(',').filter(Boolean)) {
    const [category, value] = entry.split('=');
    sql(
      `insert into due_scale_amount (fiscal_year, category, amount) values (${year}, '${category}', ${Number(value)});`,
    );
  }
}

/** Membres « E2E … » : supprimés s'ils n'ont aucun paiement, sinon passés « Anciens » (les paiements restent). */
export function resetMembers(): void {
  sql(`
    delete from due_month where due_id in (select d.id from due d join member m on m.id = d.member_id
      where m.name like 'E2E %' and not exists (select 1 from due_payment p where p.due_id = d.id));
    delete from due where member_id in (select id from member where name like 'E2E %')
      and not exists (select 1 from due_payment p where p.due_id = due.id);
    delete from member m where name like 'E2E %'
      and not exists (select 1 from due d where d.member_id = m.id);
    update member set status = 'FORMER', left_at = current_date where name like 'E2E %' and status = 'ACTIVE';
  `);
}

/**
 * SPEC 022, SC-001 : `count` membres actifs « E2E … » inscrits avant l'exercice, plus un membre de langue arabe et un membre
 * sans catégorie. Supprimés par `resetMembers`.
 */
export function seedMembers(count: number, name: string, year: number): void {
  const insert = `insert into member (id, name, search_key, phone, joined_on, status, category, preferred_language,
      created_by, created_at, updated_at)`;
  const joined = `'${year}-09-01'`;
  const author = '(select id from users limit 1), now(), now()';
  sql(`
    ${insert} select gen_random_uuid(), '${name} ' || n, lower('${name} ' || n), (47000000 + n)::text, ${joined},
      'ACTIVE', 'STUDENT', 'FR', ${author} from generate_series(1, ${count}) n;
    ${insert} values (gen_random_uuid(), '${name} arabe', lower('${name} arabe'), '46000001', ${joined}, 'ACTIVE',
      'STUDENT', 'AR', ${author});
    ${insert} values (gen_random_uuid(), '${name} à compléter', lower('${name} a completer'), '46000002', ${joined},
      'ACTIVE', null, 'FR', ${author});
  `);
}

/**
 * SPEC 038 : versement repris des classeurs (fictif), réparti sur deux exercices, à une date provisoire. Il ne se crée que
 * par l'import, d'où l'insertion en base. Libellés « E2E … » : à annuler par `cancelTransactions` en fin de parcours.
 */
export function seedImportedPayment(name: string): { first: string; second: string } {
  if (!/^E2E [\w ]+$/.test(name)) throw new Error(`Nom de test attendu : ${name}`);
  const [account, member, group, first, second] = Array.from({ length: 5 }, () => randomUUID());
  const author = '(select id from users order by created_at limit 1)';
  const part = (id: string, year: number, amount: number) => {
    const [due, payment] = [randomUUID(), randomUUID()];
    return `
      insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id, label, payee, status,
        created_by, created_at, imported, date_pending, date_group_id)
        select '${id}', 'INCOME', current_date, ${amount}, '${account}', c.id, '${name} ${year}-${year + 1}', '${name}',
          'VALIDATED', ${author}, now(), true, true, '${group}' from cash_category c where c.system_code = 'DUE';
      insert into due (id, member_id, fiscal_year) values ('${due}', '${member}', ${year});
      insert into due_payment (id, due_id, cash_transaction_id, amount, paid_on, recorded_by, recorded_at)
        values ('${payment}', '${due}', '${id}', ${amount}, current_date, ${author}, now());
      insert into due_payment_month (payment_id, month, amount) values ('${payment}', ${year === 2025 ? 11 : 0}, ${amount});`;
  };
  sql(`begin;
    insert into cash_account (id, name, type, opening_balance, active, created_at, created_by, version)
      values ('${account}', '${name}', 'MASRVI', 0, true, now(), ${author}, 0);
    insert into member (id, name, search_key, phone, phone_pending, joined_on, status, category, preferred_language,
      created_by, created_at, updated_at)
      values ('${member}', '${name}', lower('${name}'), null, true, '2025-09-01', 'ACTIVE', 'ACTIVE_MEMBER', 'FR',
        ${author}, now(), now());
    ${part(first, 2025, 40)}
    ${part(second, 2026, 80)}
    commit;`);
  return { first, second };
}

export function resetCash(): void {
  sql(`update cash_account set active = false where name like 'E2E %';`);
}

/**
 * Annule, par l'API de la session ADMIN ouverte sur `/admin/`, les opérations de test validées dont le libellé commence par
 * `label` : une opération annulée ne compte plus dans les chiffres de l'exercice, alors qu'un compte désactivé, si.
 */
export async function cancelTransactions(page: Page, label: string): Promise<void> {
  if (!label.startsWith('E2E ')) throw new Error(`Libellé de test attendu : ${label}`);
  const found = readSql(
    `select coalesce(string_agg(id::text, ','), '') from cash_transaction
     where status = 'VALIDATED' and label like '${label.replace(/'/g, "''")}%';`,
  );
  const failures = await page.evaluate(async (ids) => {
    const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
    const failed: string[] = [];
    for (const id of ids) {
      const path = `/api/admin/cashbook/transactions/${id}`;
      const { version } = await (await fetch(path)).json();
      const response = await fetch(`${path}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: JSON.stringify({ reason: 'Fin du parcours E2E', version }),
      });
      if (!response.ok) failed.push(`${id} : ${response.status}`);
    }
    return failed;
  }, found.trim().split(',').filter(Boolean));
  expect(failures, 'opérations de test annulées').toEqual([]);
}

/** SPEC 015 : supprime les subventions « E2E … », leurs rattachements et leur historique. */
export function resetGrants(): void {
  const grants = `select id from grant_funding where funder like 'E2E %'`;
  sql(`
    delete from transaction_allocation_history where grant_before in (${grants}) or grant_after in (${grants});
    delete from transaction_allocation where grant_id in (${grants});
    delete from grant_funding where funder like 'E2E %';
  `);
}

/** SPEC 015 : instantané JSON des synthèses de transparence, à restaurer après un parcours qui les modifie. */
export function instantTransparency(): string {
  return readSql("select coalesce(json_agg(t), '[]') from transparency_report t;");
}

/** Remet les synthèses de l'instantané (avant `cleanAccounts` : elles ne citent alors plus d'utilisateur `e2e-*`). */
export function restoreTransparency(instant: string): void {
  sql(`begin;
    delete from transparency_report;
    insert into transparency_report
    select * from json_populate_recordset(null::transparency_report, '${instant.replace(/'/g, "''")}');
    commit;`);
}

/** Utilisateurs `e2e-*` cités par la caisse : gardés (désactivés) car une écriture comptable ne perd pas son auteur. */
const CASH_AUTHORS = `select id from (
  select created_by from cash_account union select updated_by from cash_account
  union select updated_by from cash_category
  union select created_by from cash_transaction union select updated_by from cash_transaction
  union select decided_by from cash_transaction union select cancelled_by from cash_transaction
  union select uploaded_by from cash_receipt
  union select counted_by from cash_count union select closed_by from cash_month_closing
  union select created_by from member union select updated_by from due_scale
  union select recorded_by from due_payment
  union select created_by from grant_funding union select updated_by from grant_funding
  union select updated_by from transaction_allocation union select changed_by from transaction_allocation_history
  union select updated_by from transparency_report union select published_by from transparency_report
  ) authors(id) where id is not null`;

/** Supprime les comptes `e2e-*` et tout ce qui s'y rattache (sessions, journal, jetons). */
export function cleanAccounts(): void {
  sql(`
    update hero set updated_by = null where updated_by in (select id from users where email like 'e2e-%');
    update hero set published_by = null where published_by in (select id from users where email like 'e2e-%');
    update hero set photo_id = null, draft = null
      where photo_id in (select id from media where uploaded_by in (select id from users where email like 'e2e-%'));
    update findings set updated_by = null where updated_by in (select id from users where email like 'e2e-%');
    update findings set published_by = null where published_by in (select id from users where email like 'e2e-%');
    update setting set updated_by = null where updated_by in (select id from users where email like 'e2e-%');
    delete from action where created_by in (select id from users where email like 'e2e-%')
      or photo_id in (select id from media where uploaded_by in (select id from users where email like 'e2e-%'));
    update action set updated_by = null where updated_by in (select id from users where email like 'e2e-%');
    update action set published_by = null where published_by in (select id from users where email like 'e2e-%');
    delete from news where created_by in (select id from users where email like 'e2e-%')
      or cover_id in (select id from media where uploaded_by in (select id from users where email like 'e2e-%'));
    update news set updated_by = null, published_by = null, scheduled_by = null
      where updated_by in (select id from users where email like 'e2e-%')
        or published_by in (select id from users where email like 'e2e-%')
        or scheduled_by in (select id from users where email like 'e2e-%');
    delete from board_member where created_by in (select id from users where email like 'e2e-%');
    update board_member set updated_by = null where updated_by in (select id from users where email like 'e2e-%');
    delete from partner where created_by in (select id from users where email like 'e2e-%');
    update partner set updated_by = null where updated_by in (select id from users where email like 'e2e-%');
    update audience set updated_by = null where updated_by in (select id from users where email like 'e2e-%');
    update about set updated_by = null where updated_by in (select id from users where email like 'e2e-%');
    delete from media where uploaded_by in (select id from users where email like 'e2e-%')
      or updated_by in (select id from users where email like 'e2e-%');
    delete from spring_session where principal_name in (select id::text from users where email like 'e2e-%');
    update users set status = 'DISABLED'
      where email like 'e2e-%' and id in (${CASH_AUTHORS});
    delete from audit_log where user_id in (select id from users where email like 'e2e-%')
      and user_id not in (${CASH_AUTHORS});
    delete from users where email like 'e2e-%' and id not in (${CASH_AUTHORS});
  `);
}

/** Adresse IP fictive propre à chaque parcours, pour ne pas partager les limites par IP entre les exécutions. */
export function ipFake(): string {
  return `203.0.113.${1 + Math.floor(Math.random() * 250)}`;
}

/** Attend (au plus 20 s) le dernier e-mail reçu par cette adresse et en renvoie le sujet et le lien du backoffice. */
export async function lastEmail(
  httpRequest: APIRequestContext,
  address: string,
): Promise<{ subject: string; link: string }> {
  let last = '';
  for (let trial = 0; trial < 40; trial++) {
    const search = await httpRequest.get(`${MAILPIT}/api/v1/search`, {
      params: { query: `to:"${address}"` },
    });
    const { messages } = (await search.json()) as { messages: { ID: string; Subject: string }[] };
    if (messages.length > 0) {
      const detail = await httpRequest.get(`${MAILPIT}/api/v1/message/${messages[0].ID}`);
      const { Text } = (await detail.json()) as { Text: string };
      const link = /https?:\/\/\S+\/login\/link\/\S+/.exec(Text)?.[0];
      if (link) {
        return { subject: messages[0].Subject, link };
      }
      last = Text;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(
    `Aucun e-mail avec un lien de connexion pour ${address} (dernier texte : ${last.slice(0, 80)})`,
  );
}

/**
 * Contrôle d'accessibilité WCAG 2.2 AA par axe-core **dans le vrai navigateur** : contrairement aux tests Vitest
 * (jsdom), il calcule les contrastes de couleur.
 */
export async function verifyAccessibility(page: Page, context: string): Promise<void> {
  const source = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf-8');
  await page.evaluate(source);
  const violations = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: {
          run: (
            c: unknown,
            o: unknown,
          ) => Promise<{
            violations: {
              id: string;
              impact: string;
              help: string;
              nodes: { target: string[] }[];
            }[];
          }>;
        };
      }
    ).axe;
    const result = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return result.violations.map(
      (v) =>
        `${v.id} (${v.impact}) : ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(' ; ')}`,
    );
  });
  expect(violations, `Accessibilité : ${context}`).toEqual([]);
}

/**
 * Attend que la navigation du format affiché soit là. `isVisible()` n'attend pas : juste après un chargement, la page
 * est encore vide et un parcours sur ordinateur se croirait au téléphone.
 */
async function waitForNavigation(page: Page): Promise<void> {
  await expect(
    page.getByRole('navigation', { name: /^(Navigation|Menu) du backoffice$/ }),
  ).toBeVisible();
}

/**
 * Page « Plus » (téléphone) ou menu latéral (ordinateur) : renvoie le conteneur où se trouvent « Se déconnecter »
 * et les liens de compte, pour que les parcours restent valables aux deux largeurs (SPEC 016).
 */
export async function openAccountMenu(page: Page): Promise<void> {
  await waitForNavigation(page);
  const tabBar = page.getByRole('navigation', { name: 'Navigation du backoffice' });
  if (await tabBar.isVisible()) {
    await tabBar.getByRole('link', { name: 'Plus' }).click();
    await expect(page).toHaveURL(/\/admin\/more$/);
  }
}

/**
 * SPEC 026 : sur ordinateur, les entrées sont rangées dans des menus principaux en accordéon. Ouvre le menu `title`
 * (« Contenu du site », « Échanges », « Finances », « Réglages ») s'il est fermé ; sans effet au téléphone.
 */
export async function openSidebarMenu(page: Page, title: string): Promise<void> {
  await waitForNavigation(page);
  const sidebar = page.getByRole('navigation', { name: 'Menu du backoffice' });
  if (!(await sidebar.isVisible())) {
    return;
  }
  const button = sidebar.getByRole('button', { name: new RegExp(`^${title}`) });
  if ((await button.getAttribute('aria-expanded')) !== 'true') {
    await button.click();
  }
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}

/**
 * NFR-07 : la page ne défile pas horizontalement. Un tableau large défile dans son conteneur, jamais dans la page ;
 * le message d'échec nomme l'écran et la largeur.
 */
export async function expectNoHorizontalScroll(page: Page, label: string): Promise<void> {
  // `html` et `body` : un `overflow-x` posé plus tard sur l'un d'eux ne doit pas masquer un débordement.
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    innerWidth: window.innerWidth,
  }));
  expect(
    scrollWidth,
    `${label} : défilement horizontal (${scrollWidth} > ${innerWidth} px)`,
  ).toBeLessThanOrEqual(innerWidth);
}

/** SPEC 027, FR-001 : aucun morceau de code (règle de style, script, balise) dans le texte affiché de la page. */
export async function expectNoVisibleCode(page: Page, label: string): Promise<void> {
  expect(await page.locator('body').innerText(), `${label} : code affiché`).not.toMatch(
    /[{}]|!important|<\/?[a-z]+[^>]*>/i,
  );
}

/** Connecte un compte de test par lien magique (même parcours que les autres specs). */
export async function signIn(
  page: Page,
  request: APIRequestContext,
  role: 'ADMIN' | 'EDITOR' | 'TREASURER',
): Promise<void> {
  const email = addressUnique();
  const names = {
    ADMIN: 'Administrateur de test',
    EDITOR: 'Éditeur de test',
    TREASURER: 'Trésorier de test',
  };
  createAccount(email, role, names[role]);
  await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': ipFake() });
  await page.goto('/admin/login');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click();
  await page.goto((await lastEmail(request, email)).link);
  await expect(page).toHaveURL(/\/admin\/$/);
}

/** Subvention de test rattachée au partenaire (SPEC 007.2), créée en base ; à retirer avant `cleanAccounts`. */
export function addGrant(partnerName: string, title: string): void {
  sql(
    `insert into grant_funding (id, funder, title, granted_amount, start_date, end_date, partner_id, status,
       created_by, created_at)
     select uuidv7(), '${partnerName}', '${title}', 1, current_date, current_date, p.id, 'ONGOING', u.id, now()
     from partner p, users u where p.name = '${partnerName}' and u.email like 'e2e-%' limit 1;`,
  );
}

/** Nom du bailleur gardé par la subvention de test, ou chaîne vide. */
export function grantFunder(title: string): string {
  return readSql(`select funder from grant_funding where title = '${title}';`);
}

export function removeGrant(title: string): void {
  sql(`delete from grant_funding where title = '${title}';`);
}

/**
 * Aucun mot en lettres latines dans le contenu (`main`) d'une page arabe : texte, `aria-label` et `alt` (SPEC 008.1,
 * SC-003). Les éléments `lang="fr"` (statut bilingue) sont ignorés ; `allowed` liste les noms propres et les codes.
 */
export async function expectNoFrench(page: Page, allowed: string[] = []): Promise<void> {
  const texts = await page.locator('main').evaluate((main) => {
    const found: string[] = [];
    const french = (element: Element) => !!element.closest('[lang="fr"]');
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement!;
      if (!french(parent) && parent.checkVisibility()) {
        found.push(walker.currentNode.textContent ?? '');
      }
    }
    for (const element of main.querySelectorAll('[aria-label], [alt]')) {
      if (!french(element)) {
        found.push(element.getAttribute('aria-label') ?? '', element.getAttribute('alt') ?? '');
      }
    }
    return found;
  });
  let rest = texts.join(' ');
  for (const value of allowed) {
    rest = rest.split(value).join(' ');
  }
  expect(rest.match(/[A-Za-zÀ-ÖØ-öø-ÿ]{2,}/g) ?? []).toEqual([]);
}

/**
 * Vrai si, à l'écran, le premier nombre de chaque exercice « AAAA-AAAA » de l'élément est à gauche du second (FR-007).
 * L'ordre visuel n'apparaît pas dans le texte de la page : on compare les positions des caractères.
 */
export async function yearsReadLeftToRight(target: Locator): Promise<boolean> {
  return target.evaluate((root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const results: boolean[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      for (const match of node.data.matchAll(/\d{4}-\d{4}/g)) {
        const left = (offset: number) => {
          const range = document.createRange();
          range.setStart(node, match.index + offset);
          range.setEnd(node, match.index + offset + 1);
          return range.getBoundingClientRect().left;
        };
        results.push(left(0) < left(5));
      }
    }
    return results.length > 0 && results.every(Boolean);
  });
}

/**
 * Description de la photo d'accueil : au téléphone sous le sélecteur, sur ordinateur dans le formulaire, à la langue
 * choisie (SPEC 032). Elle est enregistrée à la sortie du champ.
 */
export async function fillHeroAlt(page: Page, language: 'fr' | 'ar', value: string) {
  const wide = (page.viewportSize()?.width ?? 0) >= 1024;
  if (wide) {
    await page.locator(`#tab-${language}`).click();
  }
  const field = page.locator(wide ? `#field-alt-${language}` : `#hero-photo-alt-${language}`);
  await expect(field).toBeEnabled({ timeout: 60_000 });
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'PATCH' && r.url().includes('/api/admin/media/'),
  );
  await field.fill(value);
  await field.blur();
  await saved;
  if (wide) {
    await page.locator('#tab-fr').click();
  }
}

/** Téléverse une photo d'actualité avec la session ouverte : sans photo, rien ne se publie (SPEC 010.2). */
export async function uploadNewsPhoto(page: Page): Promise<string> {
  const media = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1800;
    canvas.height = 1200;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#3a6ea5';
    context.fillRect(0, 0, 1800, 1200);
    const blob = await new Promise<Blob>((done) =>
      canvas.toBlob((b) => done(b!), 'image/jpeg', 0.9),
    );
    const data = new FormData();
    data.append('file', blob, 'actualite.jpg');
    data.append('slot', 'NEWS');
    const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
    const response = await fetch('/api/admin/media', {
      method: 'POST',
      headers: { 'X-XSRF-TOKEN': xsrf },
      body: data,
    });
    return { status: response.status, body: await response.json() };
  });
  expect(media.status).toBe(201);
  return media.body.id as string;
}
