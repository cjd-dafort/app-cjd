import type { AvatarTone } from 'ui';

/** Modèles des cotisations (SPEC 014, puis SPEC 022 : specs/022-cotisation-mensuelle/contracts/dues-api.md). */

export type MemberStatus = 'ACTIVE' | 'FORMER';
export type DueStatus = 'UNKNOWN_AMOUNT' | 'EXEMPT' | 'UP_TO_DATE' | 'PARTIAL' | 'LATE';
export type MonthState = 'PAID' | 'PARTIAL' | 'DUE' | 'UPCOMING' | 'EXEMPT' | 'NOT_OWED';
export type PreferredLanguage = 'FR' | 'AR';
export type MemberCategory = 'STUDENT' | 'ACTIVE_MEMBER' | 'BOARD' | 'SUPPORTER';

export interface MemberSummary {
  id: string;
  memberNumber: string | null;
  name: string;
  phone: string | null;
  category: MemberCategory | null;
  status: MemberStatus;
  anonymized: boolean;
  dueStatus: DueStatus | null;
  /** Photo de carte enregistrée (SPEC 021) : sinon les initiales. */
  hasPhoto?: boolean;
}

export interface MemberPayment {
  id: string;
  amount: number;
  paidOn: string;
  cashTransactionId: string;
  cancelled: boolean;
  /** Mois couverts, du plus ancien au plus récent. */
  months: PaymentPart[];
  /** Nul pour un paiement antérieur à la SPEC 022 : pas de reçu. */
  receiptNumber: string | null;
  note: string | null;
  unallocated: number;
  /** Date provisoire d'un versement repris, à confirmer depuis la caisse (SPEC 038). */
  datePending?: boolean;
}

/** Part d'un paiement versée à un mois (0 = septembre). */
export interface PaymentPart {
  month: number;
  amount: number;
}

export interface MemberDetail {
  id: string;
  memberNumber: string | null;
  name: string;
  phone: string | null;
  email: string | null;
  joinedOn: string;
  status: MemberStatus;
  leftAt: string | null;
  notes: string | null;
  category: MemberCategory | null;
  preferredLanguage: PreferredLanguage;
  /** Exemption en cours ; nulle si le membre n'est pas exempté. */
  exemption: { since: string; reason: string } | null;
  anonymized: boolean;
  version: number;
  history: { fiscalYear: number; label: string; payments: MemberPayment[] }[];
  /** Relances WhatsApp (SPEC 014.3), la plus récente d'abord. */
  reminders: { fiscalYear: number; language: PreferredLanguage; remindedAt: string }[];
}

export interface MemberInput {
  name: string;
  phone: string;
  email: string | null;
  joinedOn: string;
  notes: string | null;
  category: MemberCategory | null;
  status?: MemberStatus;
  confirmedWarnings?: string[];
  version?: number;
  preferredLanguage?: PreferredLanguage;
  /** Objet = exempter ; `null` = retirer ; absent = inchangée. */
  exemption?: { reason: string } | null;
  /** Retrait « posée par erreur » : les mois dus redeviennent dus. */
  exemptionMistake?: boolean;
}

/** Un mois de la grille : `due` nul si le montant est encore à confirmer. */
export interface DueMonth {
  state: MonthState;
  due: number | null;
  paid: number;
  remaining: number;
}

export interface DueLine {
  memberId: string;
  name: string;
  phone: string | null;
  category: MemberCategory | null;
  memberStatus: MemberStatus;
  /** Mensualité (barème ou particulière). */
  monthly: number | null;
  /** Total de l'exercice (12 mensualités). */
  due: number | null;
  paid: number;
  remaining: number | null;
  expectedToDate: number;
  /** Reste dû à ce jour (mois échus non soldés). */
  remainingDue: number;
  status: DueStatus;
  /** Grille de septembre à août. */
  months: DueMonth[];
  /** Dernier mois entièrement payé (0 = septembre). */
  paidThrough: number | null;
  dueMonths: number[];
  customReason: string | null;
  preferredLanguage: PreferredLanguage;
  /** Part de paiements qu'aucun mois ne peut encore recevoir. */
  unallocated: number;
  /** « CJD-0014 » ; absent avant la première carte. */
  memberNumber?: string | null;
}

/** Barème de l'exercice : montant par catégorie (nul = à confirmer) et délai de paiement. */
export interface DueScaleView {
  graceDays: number;
  amounts: Record<MemberCategory, number | null>;
}

export interface DueOverview {
  fiscalYear: number;
  label: string;
  amountKnown: boolean;
  scale: DueScaleView;
  counts: {
    upToDate: number;
    partial: number;
    late: number;
    exempt: number;
    unknownAmount: number;
  };
  collected: number;
  expected: number;
  expectedToDate: number;
  remainingDue: number;
  memberCount: number;
  /** Membres actifs sans catégorie : leur montant reste à confirmer. */
  missingCategory: number;
  lines: DueLine[];
}

export interface DueScale extends DueScaleView {
  fiscalYear: number;
  label: string;
  /** Nulle tant que le barème de l'exercice n'existe pas. */
  version: number | null;
}

export interface DueScaleInput {
  graceDays: number;
  amounts: Partial<Record<MemberCategory, number>>;
  version: number | null;
}

/** Effet d'une correction : mois qui changent et mois payés ou partiels laissés tels quels. */
export interface DueScaleCorrectionPreview {
  members: number;
  months: number;
  keptMonths: number;
  version: number;
}

export interface DueScaleCorrectionInput {
  category: MemberCategory;
  amount: number;
  reason: string;
  version: number;
}

export interface PaymentInput {
  /** Mois choisis (0 = septembre). */
  months: number[];
  amount: number;
  /** Dû affiché pour ces mois : l'API refuse (409 `DUES_CHANGED`) s'il a changé entre-temps. */
  expectedDue: number;
  paidOn: string;
  accountId: string;
  note: string | null;
}

/** Encaissement enregistré : recette en caisse, reçu numéroté et nouvelle situation du membre. */
export interface RecordedPayment {
  id: string;
  cashTransactionId: string;
  accountName: string;
  amount: number;
  months: PaymentPart[];
  receiptNumber: string;
  line: DueLine;
}

/** Relance à relire (SPEC 014.3) : message dans les deux langues ; `whatsappNumber` nul sans téléphone. */
export interface DueReminderDraft {
  /** Langue préférée du membre. */
  language: PreferredLanguage;
  texts: Record<PreferredLanguage, string>;
  whatsappNumber: string | null;
  lastRemindedAt: string | null;
  /** Numéros absents des paramètres, que le message ne cite pas. */
  missingPaymentNumbers: ('BANKILY' | 'MASRVI')[];
}

/** Message du reçu rédigé par l'API dans la langue du membre ; `whatsappUrl` nul sans téléphone. */
export interface DueMessage {
  text: string;
  whatsappUrl: string | null;
}

/** Repère affiché tant que le bureau n'a pas fixé le montant (principe V, US2-2). */
export const AMOUNT_PLACEHOLDER = '[MONTANT DE LA COTISATION À CONFIRMER]';

export const DUE_STATUS_LABELS: Record<DueStatus, string> = {
  UNKNOWN_AMOUNT: 'Montant à confirmer',
  EXEMPT: 'Exempté',
  UP_TO_DATE: 'À jour',
  PARTIAL: 'Partiel',
  LATE: 'En retard',
};

/** Couleur de la pastille à initiales selon le statut (planches BO-*-Cotisations). */
export const STATUS_TONES: Record<DueStatus, AvatarTone> = {
  UNKNOWN_AMOUNT: 'soft',
  EXEMPT: 'neutral',
  UP_TO_DATE: 'success',
  PARTIAL: 'warning',
  LATE: 'error',
};

export const CATEGORY_LABELS: Record<MemberCategory, string> = {
  STUDENT: 'Étudiant·e',
  ACTIVE_MEMBER: 'Membre actif',
  BOARD: 'Bureau',
  SUPPORTER: 'Sympathisant',
};

export const LANGUAGE_LABELS: Record<PreferredLanguage, string> = {
  FR: 'Français',
  AR: 'Arabe',
};

/** Mois de l'exercice, de septembre à août (libellés de la maquette). */
export const MONTHS = [
  'sept.',
  'oct.',
  'nov.',
  'déc.',
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
] as const;

export const MONTH_NAMES = [
  'septembre',
  'octobre',
  'novembre',
  'décembre',
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
] as const;

export const MONTH_STATE_LABELS: Record<MonthState, string> = {
  PAID: 'Payé',
  PARTIAL: 'Partiel',
  DUE: 'Dû',
  UPCOMING: 'À venir',
  EXEMPT: 'Exempté',
  NOT_OWED: 'Non concerné',
};

/** Montants du barème en une ligne : « 500 MRU », « 200 à 500 MRU » selon la catégorie. */
export function scaleSummary(scale: DueScaleView): string {
  const amounts = Object.values(scale.amounts).filter((a): a is number => a !== null);
  if (amounts.length === 0) {
    return AMOUNT_PLACEHOLDER;
  }
  const min = Math.min(...amounts);
  const max = Math.max(...amounts);
  return min === max ? formatMru(min) : `${min.toLocaleString('fr-FR')} à ${formatMru(max)}`;
}

/** Saisie d'un montant en MRU : entier strictement positif, espaces admis ; `null` si invalide. */
export function parseAmount(value: string): number | null {
  const digits = value.replace(/\s/g, '');
  const amount = /^[0-9]{1,9}$/.test(digits) ? Number(digits) : 0;
  return amount > 0 ? amount : null;
}

/** « sept. et oct. », « sept., oct. et nov. », « sept. à août » dès quatre mois qui se suivent. */
export function monthList(indexes: readonly number[]): string {
  if (indexes.length > 3 && isContinuous(indexes)) {
    return `${MONTHS[indexes[0]]} à ${MONTHS[indexes.at(-1)!]}`;
  }
  const names = indexes.map((i) => MONTHS[i]);
  return names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`;
}

function isContinuous(indexes: readonly number[]): boolean {
  return indexes.every((month, i) => i === 0 || month === indexes[i - 1] + 1);
}

/** Périodes d'un paiement : « Septembre 2026 », « 3 mois : septembre → novembre », « sept. et nov. ». */
export function periodLabel(months: readonly number[], fiscalYear: number): string {
  if (months.length === 0) {
    return 'Aucune période choisie';
  }
  if (months.length === 1) {
    const name = MONTH_NAMES[months[0]];
    return `${name[0].toUpperCase()}${name.slice(1)} ${months[0] < 4 ? fiscalYear : fiscalYear + 1}`;
  }
  return isContinuous(months)
    ? `${months.length} mois : ${MONTH_NAMES[months[0]]} → ${MONTH_NAMES[months.at(-1)!]}`
    : `${months.length} mois : ${monthList(months)}`;
}

/** Total restant à payer pour les mois choisis. */
export function dueFor(line: DueLine, months: readonly number[]): number {
  return months.reduce((sum, month) => sum + line.months[month].remaining, 0);
}

/**
 * Annonce d'un paiement partiel (US2-5) : le premier mois choisi que le montant ne solde pas, partiel ou non couvert, et
 * le reste dû des mois choisis. Nul si le montant les couvre tous.
 */
export function partialNotice(
  line: DueLine,
  months: readonly number[],
  amount: number,
): { month: string; partial: boolean; remaining: number } | null {
  let left = amount;
  for (const month of months) {
    const { remaining } = line.months[month];
    if (left < remaining) {
      return {
        month: MONTH_NAMES[month],
        partial: left > 0 || line.months[month].state === 'PARTIAL',
        remaining: dueFor(line, months) - amount,
      };
    }
    left -= remaining;
  }
  return null;
}

/** Détail sous la pastille (maquette mobile) : « Payé jusqu'à déc. », « Doit sept. et oct. · 1 000 MRU »… */
export function lineDetail(line: DueLine): string {
  switch (line.status) {
    case 'UNKNOWN_AMOUNT':
      return AMOUNT_PLACEHOLDER;
    case 'EXEMPT':
      return 'Décision du bureau';
    case 'PARTIAL': {
      const month = line.dueMonths[0];
      if (line.dueMonths.length > 1) {
        // D'autres mois sont dus après le mois entamé : le total évite de laisser croire au seul reste du mois.
        return `Doit ${monthList(line.dueMonths)} · ${formatMru(line.remainingDue)}`;
      }
      return `Reste ${formatMru(line.months[month]?.remaining ?? 0)} sur ${MONTHS[month]}`;
    }
    case 'LATE':
      return `Doit ${monthList(line.dueMonths)} · ${formatMru(line.remainingDue)}`;
    case 'UP_TO_DATE':
      return line.paidThrough === null
        ? 'Rien à payer à ce jour'
        : `Payé jusqu’à ${MONTHS[line.paidThrough]}`;
  }
}

/** Un membre à relancer : en retard ou partiel (filtre « En retard » de la maquette). */
export function isBehind(status: DueStatus): boolean {
  return status === 'LATE' || status === 'PARTIAL';
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

/** Clé de recherche : minuscules, sans accents ni signes diacritiques (recherche locale, SC-004). */
export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * Filtre local du registre : nom (casse, accents), téléphone (espaces ignorés) ou numéro CJD (US1-3, SPEC 014.1,
 * FR-003). Même règle que `MemberSearch` côté API.
 */
export function matches(
  member: { name: string; phone: string | null; memberNumber?: string | null },
  query: string,
): boolean {
  const q = searchKey(query);
  if (!q) {
    return true;
  }
  const number = /^cjd[\s-]*(\d+)$/.exec(q);
  const own = member.memberNumber?.slice('CJD-'.length);
  if (number) {
    return own !== undefined && Number(own) === Number(number[1]);
  }
  if (searchKey(member.name).includes(q)) {
    return true;
  }
  if (!/^[\d\s+().-]+$/.test(q)) {
    return false;
  }
  const digits = q.replace(/\D/g, '');
  return (
    digits.length > 0 &&
    ((member.phone ?? '').replace(/\D/g, '').includes(digits) || own === digits)
  );
}

export function formatMru(amount: number): string {
  return `${amount.toLocaleString('fr-FR')} MRU`;
}

/** Téléphone d'un membre ; absent de la fiche, il reste à demander (SPEC 038). */
export function memberPhone(member: { phone: string | null; anonymized: boolean }): string {
  return member.phone || member.anonymized ? formatPhone(member.phone) : '[À CONFIRMER]';
}

/** Numéro mauritanien groupé par deux chiffres. */
export function formatPhone(phone: string | null): string {
  if (!phone) {
    return '—';
  }
  return /^[0-9]{8}$/.test(phone) ? phone.replace(/(\d{2})(?=\d)/g, '$1 ') : phone;
}

/** Date de la dernière relance : « 25 déc. 2026 », « jamais ». */
export function reminderDate(instant: string | null | undefined, now: Date = new Date()): string {
  if (!instant) {
    return 'jamais';
  }
  const day = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeZone: 'Africa/Nouakchott',
  });
  const date = day.format(new Date(instant));
  return date === day.format(now) ? 'aujourd’hui' : date;
}

/** Exercice d'une date ISO (septembre à août). */
export function fiscalYearOf(isoDate: string): number {
  const [year, month] = isoDate.split('-').map(Number);
  return month >= 9 ? year : year - 1;
}

export function currentFiscalYear(today = new Date()): number {
  return today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
}

export function todayIso(today = new Date()): string {
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${m}-${d}`;
}

/**
 * Situation du membre une fois `received` encaissé sur les mois choisis (BO-PC-Encaissement) ; sans mois choisi, sa
 * situation actuelle.
 */
export function dueSituation(line: DueLine, months: readonly number[], received = 0): string {
  const due = dueFor(line, months);
  const missing =
    Math.max(0, due - received) +
    line.dueMonths
      .filter((month) => !months.includes(month))
      .reduce((sum, month) => sum + line.months[month].remaining, 0);
  if (received < due || (missing && line.status === 'PARTIAL' && !months.length)) {
    return `Partiel · reste ${formatMru(missing)}`;
  }
  if (missing) {
    return `En retard · reste ${formatMru(missing)}`;
  }
  // Dernier mois payé sans trou depuis septembre ; les mois non dus ne coupent pas la suite.
  let last: number | null = null;
  for (const [i, month] of line.months.entries()) {
    if (month.state === 'PAID' || months.includes(i)) {
      last = i;
    } else if (month.remaining > 0 || month.state === 'UPCOMING') {
      break;
    }
  }
  return last === null ? 'À jour' : `À jour jusqu’en ${MONTH_NAMES[last]}`;
}
