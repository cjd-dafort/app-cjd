/** Modèles de la SPEC 014 (contrat : specs/014-membres-cotisations/contracts/members-api.md). */

export type MemberStatus = 'ACTIVE' | 'FORMER';
export type DueStatus = 'UNKNOWN_AMOUNT' | 'UP_TO_DATE' | 'PARTIAL' | 'TO_PAY' | 'LATE';
export type Overpayment = 'CARRY_FORWARD' | 'KEEP';

export interface MemberSummary {
  id: string;
  name: string;
  phone: string | null;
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
  status?: MemberStatus;
  confirmedWarnings?: string[];
  version?: number;
}

export interface DueLine {
  memberId: string;
  name: string;
  phone: string | null;
  memberStatus: MemberStatus;
  due: number | null;
  paid: number;
  remaining: number | null;
  status: DueStatus;
  customReason: string | null;
}

export interface DueOverview {
  fiscalYear: number;
  label: string;
  amountKnown: boolean;
  scaleAmount: number | null;
  deadline: string;
  counts: { upToDate: number; partial: number; toPay: number; late: number; unknownAmount: number };
  collected: number;
  expected: number;
  lines: DueLine[];
}

export interface DueScale {
  fiscalYear: number;
  label: string;
  amount: number;
  deadline: string;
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
  UP_TO_DATE: 'À jour',
  PARTIAL: 'Partiel',
  TO_PAY: 'À payer',
  LATE: 'En retard',
};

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
