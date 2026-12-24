import { formatMru } from 'ui';
import { FieldChange, TransactionDetail } from './cash.models';
import { longDate, moment } from './dates';

const VERBS: Record<string, string> = {
  'cash.transaction.created': 'créée',
  'cash.transaction.updated': 'modifiée',
  'cash.transaction.validated': 'validée',
  'cash.transaction.rejected': 'rejetée',
  'cash.transaction.cancelled': 'annulée',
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
    return change.field === 'DATE' ? longDate(value) : `« ${value} »`;
  };
  return `${FIELDS[change.field]} ${show(change.from)} → ${show(change.to)}`;
}

/** Lignes de l'historique d'une opération (BO-Mobile-Operation-Detail) : quand, quoi, par qui. */
export function historyLines(t: TransactionDetail): string[] {
  // Montant à la création : la première ancienne valeur tracée, sinon le montant actuel.
  const initial = t.history.flatMap((h) => h.changes ?? []).find((c) => c.field === 'AMOUNT');
  return t.history.map((h) => {
    const when = moment(h.at);
    const by = h.by ?? '—';
    const changes = h.changes ?? [];
    if (changes.length) {
      return `${when} — ${changes.map(describe).join(', ')}, par ${by}`;
    }
    const line = `${when} — ${VERBS[h.action] ?? h.action} par ${by}`;
    return h.action === 'cash.transaction.created'
      ? `${line} (montant ${formatMru(Number(initial?.from ?? t.amount))})`
      : line;
  });
}

/** « 1,2 Mo » ou « 120 ko ». */
export function fileSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
    : `${Math.max(1, Math.round(bytes / 1024))} ko`;
}
