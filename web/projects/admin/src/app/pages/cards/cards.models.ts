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
  revocationNote: string | null;
  /** Auteur d'une révocation (SPEC 021.1) ; nul s'il n'est plus connu. */
  revokedByName: string | null;
  revokedAt: string | null;
  issuedAt: string;
  validUntil: string;
  dueAlert: boolean;
  verificationCount: number;
  lastVerifiedAt: string | null;
  /** Seulement pour la carte active et les cartes révoquées du panneau. */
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
    /** « En retard · doit sept. et oct. » ; nul hors retard ou paiement partiel. */
    dueSummary: string | null;
    /** Dernier mois payé d’un membre à jour (« déc. »). */
    paidThrough: string | null;
  };
  activeCard: Card | null;
  qr: { size: number; path: string } | null;
  club: UiCardClub;
  history: Card[];
}

/** Motifs de la planche ordinateur, retenus sur les deux formats (SPEC 021.1, point ouvert n° 43). */
export const REVOCATION_REASON_LABELS: Record<RevocationReason, string> = {
  LOST: 'Carte perdue ou volée',
  LEFT_CLUB: 'Membre exclu ou démissionnaire',
  ERROR: 'Erreur sur la carte',
};

/** « 2 octobre 2026 ». */
export function fullDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));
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
export const CARD_STATE_TONES: Record<CardState, 'success' | 'info' | 'warning' | 'error'> = {
  ACTIVE: 'success',
  TO_GENERATE: 'info',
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
  // Une carte révoquée reste à l'aperçu, avec son code et son QR (planches).
  const card =
    view.activeCard ??
    view.history.find(
      (c) => c.fiscalYear === view.eligibility.fiscalYear && c.status === 'REVOKED',
    ) ??
    null;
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

/** « 31 août 2027 ». */
export function fiscalYearEnd(fiscalYear: number): string {
  return fullDate(`${fiscalYear + 1}-08-31`);
}

/**
 * « 5 · il y a 3 jours » au téléphone, « 5, dernière il y a 3 jours » sur ordinateur (planches de la carte) ; au-delà
 * d'une semaine, la date (« le 9 oct. »).
 */
export function verificationCount(card: Card, wide = false, now: Date = new Date()): string {
  if (card.verificationCount === 0) {
    return card.status === 'REVOKED' ? 'Aucune' : 'Jamais vérifiée';
  }
  if (!card.lastVerifiedAt) {
    return `${card.verificationCount}`;
  }
  const days = Math.floor((now.getTime() - Date.parse(card.lastVerifiedAt)) / 86_400_000);
  const date = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(card.lastVerifiedAt));
  const ago =
    days < 1
      ? 'aujourd’hui'
      : days === 1
        ? 'hier'
        : days < 7
          ? `il y a ${days} jours`
          : `le ${date}`;
  return wide ? `${card.verificationCount}, dernière ${ago}` : `${card.verificationCount} · ${ago}`;
}

/** Réponse d'un changement de photo (SPEC 021.2) ; la révision est à redonner pour annuler. */
export interface PhotoStatus {
  hasPhoto: boolean;
  revision: number;
}

/** Dimensions de l'original et cadrage enregistré ; `crop` nul : cadrage centré. */
export interface PhotoFraming {
  width: number;
  height: number;
  crop: { x: number; y: number; w: number; h: number } | null;
  revision: number;
}
