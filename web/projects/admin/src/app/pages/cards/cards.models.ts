/** Modèles de la SPEC 021 (contrat : specs/021-cartes-membre/contracts/cards-api.md). */
import type { UiCardClub, UiCardHolder } from 'ui';
import { DueStatus, MemberCategory, initials } from '../dues/dues.models';

export type CardStatus = 'ACTIVE' | 'REVOKED' | 'REPLACED' | 'EXPIRED';
export type RevocationReason = 'LOST' | 'LEFT_CLUB' | 'ERROR';

export interface Card {
  id: string;
  memberId: string;
  fiscalYear: number;
  fiscalYearLabel: string;
  memberNumber: string;
  printedName: string;
  category: MemberCategory | null;
  categoryLabel: string;
  status: CardStatus;
  expired: boolean;
  revocationReason: RevocationReason | null;
  revocationReasonLabel: string | null;
  issuedAt: string;
  validUntil: string;
  dueAlert: boolean;
  verificationCount: number;
  lastVerifiedAt: string | null;
  /** Seulement pour la carte active du panneau. */
  verificationCode: string | null;
  verificationUrl: string | null;
}

export interface CardList {
  fiscalYear: number;
  fiscalYearLabel: string;
  cards: Card[];
}

export interface MemberCard {
  member: {
    id: string;
    name: string;
    category: MemberCategory | null;
    categoryLabel: string;
    memberNumber: string | null;
    hasPhoto: boolean;
    active: boolean;
  };
  eligibility: {
    fiscalYear: number;
    fiscalYearLabel: string;
    eligible: boolean;
    dueStatus: DueStatus;
    reason: string | null;
  };
  activeCard: Card | null;
  qr: { size: number; path: string } | null;
  club: UiCardClub;
  history: Card[];
}

/** État de la carte d'un membre dans la liste (planches BO-Cartes). */
export type CardState = 'ACTIVE' | 'TO_GENERATE' | 'BLOCKED' | 'REVOKED';

export const CARD_STATE_LABELS: Record<CardState, string> = {
  ACTIVE: 'Active',
  TO_GENERATE: 'À générer',
  BLOCKED: 'Bloquée',
  REVOKED: 'Révoquée',
};

export const CARD_STATUS_LABELS: Record<CardStatus, string> = {
  ACTIVE: 'Active',
  REVOKED: 'Révoquée',
  REPLACED: 'Remplacée',
  EXPIRED: 'Expirée',
};

/** Classe de pastille (planche : ok, neutre, warn, err). */
export const CARD_STATE_TONES: Record<CardState, 'success' | 'neutral' | 'warning' | 'error'> = {
  ACTIVE: 'success',
  TO_GENERATE: 'neutral',
  BLOCKED: 'warning',
  REVOKED: 'error',
};

export function isEligible(status: DueStatus | null): boolean {
  return status === 'UP_TO_DATE' || status === 'EXEMPT';
}

/**
 * État de la carte d'un membre actif pour l'exercice : une carte active l'emporte, puis une carte révoquée (sans
 * remplaçante), puis l'éligibilité (FR-002).
 */
export function cardState(cards: Card[], dueStatus: DueStatus | null): CardState {
  if (cards.some((c) => c.status === 'ACTIVE')) {
    return 'ACTIVE';
  }
  if (cards.some((c) => c.status === 'REVOKED')) {
    return 'REVOKED';
  }
  return isEligible(dueStatus) ? 'TO_GENERATE' : 'BLOCKED';
}

/** jj/mm/aaaa dans le fuseau du club (UTC). */
export function shortDate(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

/** « 2 oct. 2026 ». */
export function longDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));
}

/** Fin de validité d'une carte de l'exercice (31 août de l'année de fin). */
export function endOfFiscalYear(fiscalYear: number): string {
  return `31/08/${fiscalYear + 1}`;
}

/** Ce que l'aperçu affiche : la carte active, ou la future carte du membre. */
export function holderOf(view: MemberCard, photoUrl: string | null): UiCardHolder {
  const card = view.activeCard;
  return {
    name: card?.printedName ?? view.member.name,
    initials: initials(card?.printedName ?? view.member.name),
    categoryLabel: card?.categoryLabel ?? view.member.categoryLabel,
    memberNumber: card?.memberNumber ?? view.member.memberNumber ?? '····',
    validUntil: card ? shortDate(card.validUntil) : endOfFiscalYear(view.eligibility.fiscalYear),
    fiscalYearLabel: card?.fiscalYearLabel ?? view.eligibility.fiscalYearLabel,
    code: card?.verificationCode ?? null,
    qr: card ? view.qr : null,
    photoUrl,
  };
}

/** Lien de la page publique de vérification (FR-006), sans le code dans le journal du navigateur. */
export function verificationCount(card: Card): string {
  if (card.verificationCount === 0) {
    return 'Jamais vérifiée';
  }
  return (
    `${card.verificationCount}` +
    (card.lastVerifiedAt ? ` · dernière le ${longDate(card.lastVerifiedAt)}` : '')
  );
}
