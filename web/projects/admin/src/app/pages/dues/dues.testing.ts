import { DueLine, DueOverview, MemberDetail, MemberSummary } from './dues.models';

export function line(partial: Partial<DueLine> = {}): DueLine {
  return {
    memberId: 'm1',
    name: 'Aminetou Mint Ahmed',
    phone: '22334455',
    memberStatus: 'ACTIVE',
    due: 500,
    paid: 0,
    remaining: 500,
    status: 'LATE',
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
    deadline: '2026-10-01',
    counts: { upToDate: 1, partial: 1, toPay: 0, late: 1, unknownAmount: 0 },
    collected: 700,
    expected: 1500,
    lines: [
      line(),
      line({
        memberId: 'm2',
        name: 'Oumar Ba',
        phone: '33445566',
        paid: 200,
        remaining: 300,
        status: 'PARTIAL',
      }),
      line({
        memberId: 'm3',
        name: 'Salou Camara',
        phone: '44556677',
        paid: 500,
        remaining: 0,
        status: 'UP_TO_DATE',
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
    anonymized: false,
    version: 0,
    history: [],
    ...partial,
  };
}
