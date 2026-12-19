/** Modèles des cotisations (SPEC 014, puis SPEC 022 : specs/022-cotisation-mensuelle/contracts/dues-api.md). */

export type MemberStatus = 'ACTIVE' | 'FORMER';
export type DueStatus = 'UNKNOWN_AMOUNT' | 'EXEMPT' | 'UP_TO_DATE' | 'PARTIAL' | 'LATE';
export type MonthState = 'PAID' | 'PARTIAL' | 'DUE' | 'UPCOMING' | 'EXEMPT' | 'NOT_OWED';
export type PreferredLanguage = 'FR' | 'AR';
export type MemberCategory = 'STUDENT' | 'ACTIVE_MEMBER' | 'BOARD' | 'SUPPORTER';
export type Overpayment = 'CARRY_FORWARD' | 'KEEP';

export interface MemberSummary {
  id: string;
  name: string;
  phone: string | null;
  category: MemberCategory | null;
  status: MemberStatus;
  anonymized: boolean;
  dueStatus: DueStatus | null;
}

export interface MemberPayment {
  id: string;
  amount: number;
  paidOn: string;
  cashTransactionId: string;
  cancelled: boolean;
}

export interface MemberDetail {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  joinedOn: string;
  status: MemberStatus;
  leftAt: string | null;
  notes: string | null;
  category: MemberCategory | null;
  anonymized: boolean;
  version: number;
  history: { fiscalYear: number; label: string; payments: MemberPayment[] }[];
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

export interface DueScale {
  fiscalYear: number;
  label: string;
  /** Mensualité en MRU. */
  amount: number;
  graceDays: number;
  version: number;
}

export interface PaymentInput {
  amount: number;
  paidOn: string;
  accountId: string;
  overpayment?: Overpayment;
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

export const CATEGORY_LABELS: Record<MemberCategory, string> = {
  STUDENT: 'Étudiant',
  ACTIVE_MEMBER: 'Membre actif',
  BOARD: 'Bureau',
  SUPPORTER: 'Sympathisant',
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

export const MONTH_STATE_LABELS: Record<MonthState, string> = {
  PAID: 'Payé',
  PARTIAL: 'Partiel',
  DUE: 'Dû',
  UPCOMING: 'À venir',
  EXEMPT: 'Exempté',
  NOT_OWED: 'Non concerné',
};

/** Mensualité à afficher pour le barème (le premier montant fixé, dans l'ordre des catégories). */
export function scaleMonthly(scale: DueScaleView): number | null {
  const order: MemberCategory[] = ['ACTIVE_MEMBER', 'STUDENT', 'BOARD', 'SUPPORTER'];
  for (const category of order) {
    const amount = scale.amounts[category];
    if (amount !== null && amount !== undefined) {
      return amount;
    }
  }
  return null;
}

/** « sept. et oct. », « sept., oct. et nov. » */
function monthList(indexes: number[]): string {
  const names = indexes.map((i) => MONTHS[i]);
  return names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`;
}

/** Détail sous la pastille (maquette mobile) : « Payé jusqu'à déc. », « Doit sept. et oct. · 1 000 MRU »… */
export function lineDetail(line: DueLine): string {
  switch (line.status) {
    case 'UNKNOWN_AMOUNT':
      return AMOUNT_PLACEHOLDER;
    case 'EXEMPT':
      return line.customReason ?? 'Décision du bureau';
    case 'PARTIAL': {
      const month = line.dueMonths[0];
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

/** Filtre local par nom ou téléphone, insensible à la casse, aux accents et aux espaces du numéro (US1-3). */
export function matches(member: { name: string; phone: string | null }, query: string): boolean {
  const q = searchKey(query);
  if (!q) {
    return true;
  }
  const digits = q.replace(/[^0-9]/g, '');
  return (
    searchKey(member.name).includes(q) ||
    (digits.length > 0 && (member.phone ?? '').replace(/[^0-9]/g, '').includes(digits))
  );
}

/** Message de relance prérempli, en français (US4-2) ; aucun envoi automatique. */
export function reminderMessage(name: string, label: string, remaining: number | null): string {
  const amount = remaining === null ? '' : ` (reste : ${formatMru(remaining)})`;
  return (
    `Bonjour ${name}, c'est le bureau du Club des Jeunes de Dafort. ` +
    `Petit rappel : votre cotisation de l'exercice ${label} n'est pas encore réglée${amount}. Merci !`
  );
}

/** Lien WhatsApp vers le numéro du membre (8 chiffres → indicatif 222), ou `null` sans numéro. */
export function whatsappLink(phone: string | null, message: string): string | null {
  if (!phone) {
    return null;
  }
  const digits = phone.replace(/[^0-9]/g, '');
  const international = phone.startsWith('+') ? digits : `222${digits}`;
  return `https://wa.me/${international}?text=${encodeURIComponent(message)}`;
}

export function formatMru(amount: number): string {
  return `${amount.toLocaleString('fr-FR')} MRU`;
}

/** Numéro mauritanien groupé par deux chiffres. */
export function formatPhone(phone: string | null): string {
  if (!phone) {
    return '—';
  }
  return /^[0-9]{8}$/.test(phone) ? phone.replace(/(\d{2})(?=\d)/g, '$1 ') : phone;
}

export function currentFiscalYear(today = new Date()): number {
  return today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
}

export function todayIso(today = new Date()): string {
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${m}-${d}`;
}
