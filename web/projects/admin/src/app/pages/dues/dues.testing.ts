import { DueLine, DueOverview, MemberDetail, MemberSummary } from './dues.models';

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
    months: ['DUE', 'DUE', ...Array<'UPCOMING'>(10).fill('UPCOMING')],
    paidThrough: null,
    dueMonths: [0, 1],
    customReason: null,
    ...partial,
  };
}

export function dueOverview(partial: Partial<DueOverview> = {}): DueOverview {
  return {
    fiscalYear: 2026,
    label: '2026-2027',
    amountKnown: true,
    scaleAmount: 500,
    graceDays: 30,
    counts: { upToDate: 1, partial: 1, late: 1, exempt: 0, unknownAmount: 0 },
    collected: 1800,
    expected: 18000,
    expectedToDate: 3000,
    remainingDue: 1200,
    memberCount: 3,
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
        months: ['PAID', 'PARTIAL', ...Array<'UPCOMING'>(10).fill('UPCOMING')],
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
        months: ['PAID', 'PAID', 'PAID', 'PAID', ...Array<'UPCOMING'>(8).fill('UPCOMING')],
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
    name: 'Aminetou Mint Ahmed',
    phone: '22334455',
    email: null,
    joinedOn: '2026-09-15',
    status: 'ACTIVE',
    leftAt: null,
    notes: null,
    category: null,
    anonymized: false,
    version: 0,
    history: [],
    ...partial,
  };
}
