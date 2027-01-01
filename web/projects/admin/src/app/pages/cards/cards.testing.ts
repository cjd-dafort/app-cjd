import { MemberSummary } from '../dues/dues.models';
import { Card, MemberCard } from './cards.models';

export function card(partial: Partial<Card> = {}): Card {
  return {
    id: 'c1',
    memberId: 'm1',
    fiscalYear: 2026,
    fiscalYearLabel: '2026-2027',
    memberNumber: 'CJD-0003',
    printedName: 'Aminetou Mint Ahmed',
    category: 'STUDENT',
    categoryLabel: 'Étudiant',
    status: 'ACTIVE',
    expired: false,
    revocationReason: null,
    revocationReasonLabel: null,
    revocationNote: null,
    revokedByName: null,
    revokedAt: null,
    issuedAt: '2026-10-02T09:00:00Z',
    validUntil: '2027-08-31T23:59:59Z',
    dueAlert: false,
    verificationCount: 0,
    lastVerifiedAt: null,
    verificationCode: null,
    verificationUrl: null,
    ...partial,
  };
}

export function memberSummary(partial: Partial<MemberSummary> = {}): MemberSummary {
  return {
    id: 'm1',
    memberNumber: null,
    name: 'Aminetou Mint Ahmed',
    phone: '22334455',
    category: 'STUDENT',
    status: 'ACTIVE',
    anonymized: false,
    dueStatus: 'UP_TO_DATE',
    ...partial,
  };
}

export function memberCard(partial: Partial<MemberCard> = {}): MemberCard {
  return {
    member: {
      id: 'm1',
      name: 'Aminetou Mint Ahmed',
      category: 'STUDENT',
      categoryLabel: 'Étudiant',
      memberNumber: null,
      hasPhoto: false,
      active: true,
    },
    eligibility: {
      fiscalYear: 2026,
      fiscalYearLabel: '2026-2027',
      eligible: true,
      dueStatus: 'UP_TO_DATE',
      reason: null,
      dueSummary: null,
      paidThrough: null,
    },
    activeCard: null,
    qr: null,
    club: {
      nameFr: 'Club des Jeunes de Dafort',
      nameAr: 'نادي شباب دافورت',
      receipt: '[À CONFIRMER]',
      phone: '[À CONFIRMER]',
      domain: 'cjd.example.test',
      logoUrl: null,
    },
    history: [],
    ...partial,
  };
}
