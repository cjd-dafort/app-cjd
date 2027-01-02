import { formatMru } from 'ui';
import { FieldChange, TransactionDetail } from './cash.models';
import { clock, longDate, shortMoment } from './dates';

const VERBS: Record<string, string> = {
  'cash.transaction.created': 'créée',
  'cash.transaction.updated': 'modifiée',
  'cash.transaction.validated': 'validée',
  'cash.transaction.validation_undone': 'validation annulée',
  'cash.transaction.rejected': 'rejetée',
  'cash.transaction.cancelled': 'annulée',
  'cash.transaction.receipt_added': 'justificatif joint',
};

const FIELDS: Record<FieldChange['field'], string> = {
  AMOUNT: 'montant',
  DATE: 'date',
  ACCOUNT: 'compte',
  CATEGORY: 'catégorie',
  LABEL: 'libellé',
  PAYEE: 'bénéficiaire',
  RECEIPT: 'justificatif',
};

function describe(change: FieldChange): string {
  if (change.field === 'RECEIPT') {
    return 'justificatif remplacé';
  }
  const show = (value: string | null) => {
    if (value === null) {
      return '—';
    }
    if (change.field === 'AMOUNT') {
      return formatMru(Number(value));
    }
    return change.field === 'DATE' ? longDate(value) : `« ${isolate(value)} »`;
  };
  return `${FIELDS[change.field]} ${show(change.from)} → ${show(change.to)}`;
}

/** Isole un texte saisi (U+2068…U+2069) : un nom en arabe ne réordonne pas le reste de la ligne. */
function isolate(value: string): string {
  return `\u2068${value}\u2069`;
}

/**
 * Montant à la création : la première ancienne valeur tracée, sinon le montant actuel. Inconnu (null) si une
 * modification sans détail (antérieure à la SPEC 013.1) précède : elle a pu changer le montant.
 */
function initialAmount(t: TransactionDetail): number | null {
  for (const h of t.history) {
    const amount = h.changes?.find((c) => c.field === 'AMOUNT');
    if (amount) {
      return Number(amount.from);
    }
    if (h.action === 'cash.transaction.updated' && !h.changes?.length) {
      return null;
    }
  }
  return t.amount;
}

/** Quand (date courte, et heure seule pour la fiche) et quoi. */
export interface HistoryLine {
  when: string;
  clock: string;
  text: string;
}

export function historyLine(at: string, text: string): HistoryLine {
  return { when: shortMoment(at), clock: clock(at), text };
}

/** Lignes de l'historique d'une opération (BO-Mobile-Operation-Detail) : quand, quoi, par qui. */
export function historyLines(t: TransactionDetail): HistoryLine[] {
  const initial = initialAmount(t);
  return t.history.map((h) => {
    const by = h.by ? isolate(h.by) : '—';
    const changes = h.changes ?? [];
    if (changes.length) {
      return historyLine(h.at, `${changes.map(describe).join(', ')}, par ${by}`);
    }
    const line = `${VERBS[h.action] ?? h.action} par ${by}`;
    return historyLine(
      h.at,
      h.action === 'cash.transaction.created' && initial !== null
        ? `${line} (montant ${formatMru(initial)})`
        : line,
    );
  });
}

/** « 1,2 Mo » ou « 120 ko ». */
export function fileSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
    : `${Math.max(1, Math.round(bytes / 1024))} ko`;
}
