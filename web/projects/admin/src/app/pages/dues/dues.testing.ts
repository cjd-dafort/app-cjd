import {
  DueLine,
  DueMonth,
  DueOverview,
  DueScale,
  MemberDetail,
  MemberSummary,
  MemberPayment,
  MonthState,
  RecordedPayment,
  currentFiscalYear,
} from './dues.models';

/** Mois de la grille : montant de 500 MRU, payé en entier ou non selon l'état. */
export function grid(...states: MonthState[]): DueMonth[] {
  return Array.from({ length: 12 }, (_, i) => {
    const state = states[i] ?? 'UPCOMING';
    return {
      state,
      due: 500,
      paid: state === 'PAID' ? 500 : state === 'PARTIAL' ? 300 : 0,
      remaining: state === 'PAID' ? 0 : state === 'PARTIAL' ? 200 : 500,
    };
  });
}

export function line(partial: Partial<DueLine> = {}): DueLine {
  return {
    memberId: 'm1',
    name: 'Aminetou Mint Ahmed',
    phone: '22334455',
    category: 'STUDENT',
    memberStatus: 'ACTIVE',
    monthly: 500,
    due: 6000,
    paid: 0,
    remaining: 6000,
    expectedToDate: 1000,
    remainingDue: 1000,
    status: 'LATE',
    months: grid('DUE', 'DUE'),
    paidThrough: null,
    dueMonths: [0, 1],
    customReason: null,
    preferredLanguage: 'FR',
    unallocated: 0,
    ...partial,
  };
}

export function dueOverview(partial: Partial<DueOverview> = {}): DueOverview {
  return {
    fiscalYear: 2026,
    label: '2026-2027',
    amountKnown: true,
    scale: {
      graceDays: 30,
      amounts: { STUDENT: 500, ACTIVE_MEMBER: 500, BOARD: 500, SUPPORTER: 500 },
    },
    counts: { upToDate: 1, partial: 1, late: 1, exempt: 0, unknownAmount: 0 },
    collected: 1800,
    expected: 18000,
    expectedToDate: 3000,
    remainingDue: 1200,
    memberCount: 3,
    missingCategory: 0,
    lines: [
      line(),
      line({
        memberId: 'm2',
        name: 'Oumar Ba',
        phone: '33445566',
        category: 'ACTIVE_MEMBER',
        paid: 800,
        remaining: 5200,
        remainingDue: 200,
        status: 'PARTIAL',
        months: grid('PAID', 'PARTIAL'),
        paidThrough: 0,
        dueMonths: [1],
      }),
      line({
        memberId: 'm3',
        name: 'Salou Camara',
        phone: '44556677',
        category: 'BOARD',
        paid: 2000,
        remaining: 4000,
        remainingDue: 0,
        status: 'UP_TO_DATE',
        months: grid('PAID', 'PAID', 'PAID', 'PAID'),
        paidThrough: 3,
        dueMonths: [],
      }),
    ],
    ...partial,
  };
}

export function summary(partial: Partial<MemberSummary> = {}): MemberSummary {
  return {
    id: 'm1',
    memberNumber: null,
    name: 'Aminetou Mint Ahmed',
    phone: '22334455',
    category: null,
    status: 'ACTIVE',
    anonymized: false,
    dueStatus: 'LATE',
    ...partial,
  };
}

export function memberDetail(partial: Partial<MemberDetail> = {}): MemberDetail {
  return {
    id: 'm1',
    memberNumber: null,
    name: 'Aminetou Mint Ahmed',
    phone: '22334455',
    email: null,
    joinedOn: '2026-09-15',
    status: 'ACTIVE',
    leftAt: null,
    notes: null,
    category: null,
    preferredLanguage: 'FR',
    exemption: null,
    anonymized: false,
    version: 0,
    history: [],
    reminders: [],
    ...partial,
  };
}

export function dueScale(partial: Partial<DueScale> = {}): DueScale {
  return {
    fiscalYear: currentFiscalYear(),
    label: 'exercice',
    graceDays: 30,
    amounts: { STUDENT: 200, ACTIVE_MEMBER: 5000, BOARD: null, SUPPORTER: null },
    version: 3,
    ...partial,
  };
}

export function payment(partial: Partial<MemberPayment> = {}): MemberPayment {
  return {
    id: 'p1',
    amount: 1000,
    paidOn: '2026-10-14',
    cashTransactionId: 't1',
    cancelled: false,
    months: [
      { month: 0, amount: 500 },
      { month: 1, amount: 500 },
    ],
    receiptNumber: 'CJD-2026-0148',
    note: null,
    unallocated: 0,
    ...partial,
  };
}

export function recorded(partial: Partial<RecordedPayment> = {}): RecordedPayment {
  return {
    id: 'p1',
    cashTransactionId: 't1',
    accountName: 'Espèces',
    amount: 1000,
    months: payment().months,
    receiptNumber: 'CJD-2026-0148',
    line: line({
      status: 'UP_TO_DATE',
      paid: 1000,
      remainingDue: 0,
      months: grid('PAID', 'PAID'),
      paidThrough: 1,
      dueMonths: [],
    }),
    ...partial,
  };
}
