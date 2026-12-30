/** Types alignés sur specs/009-contact-messagerie/contracts/messages-api.yaml. */
export type MessageStatus = 'NEW' | 'READ' | 'HANDLED';
export type ContactType = 'EMAIL' | 'PHONE';
export type CopyStatus = 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
export type SiteLanguage = 'FR' | 'AR';
export type Profile =
  | 'PARENT_OR_STUDENT'
  | 'FUTURE_VOLUNTEER'
  | 'DONOR'
  | 'NGO_OR_FUNDER'
  | 'COMPANY'
  | 'PUBLIC_INSTITUTION';

/** Onglet de la liste ; sans filtre, tous. « À traiter » n'existe que sur ordinateur (SPEC 034). */
export type MessageFilter = 'ALL' | 'UNREAD' | 'TO_HANDLE' | 'HANDLED';

/** Statut d'un message, voulu ou d'avant un changement groupé. */
export interface StatusChange {
  id: string;
  status: MessageStatus;
}

export interface MessageSummary {
  id: string;
  name: string;
  profile: Profile;
  status: MessageStatus;
  receivedAt: string;
  preview: string;
}

export interface MessageList {
  items: MessageSummary[];
  page: number;
  size: number;
  total: number;
  counts: { all: number; unread: number; toHandle: number; handled: number };
  recipientConfigured: boolean;
  recipient: string | null;
  /** Messages dont la copie e-mail a échoué définitivement ou n'a pas été tentée. */
  copyFailures: number;
}

export interface MessageView {
  id: string;
  name: string;
  contact: string;
  contactType: ContactType;
  profile: Profile;
  text: string;
  language: SiteLanguage;
  status: MessageStatus;
  receivedAt: string;
  handledBy: string | null;
  handledAt: string | null;
  note: string | null;
  noteUpdatedBy: string | null;
  noteUpdatedAt: string | null;
  copyStatus: CopyStatus;
}

/** Changement envoyé en `PATCH` : `note` absent = ne pas toucher ; `null` = effacer. */
export interface MessagePatch {
  handled?: boolean;
  note?: string | null;
}

export const PROFILE_LABELS: Record<Profile, string> = {
  PARENT_OR_STUDENT: 'Parent ou élève',
  FUTURE_VOLUNTEER: 'Futur bénévole',
  DONOR: 'Donateur',
  NGO_OR_FUNDER: 'ONG ou bailleur',
  COMPANY: 'Entreprise',
  PUBLIC_INSTITUTION: 'Institution publique',
};

/** Statuts tels que l'ordinateur les nomme (SPEC 009.1, FR-002). */
export const STATUS_LABELS: Record<MessageStatus, string> = {
  NEW: 'Non lu',
  READ: 'À traiter',
  HANDLED: 'Traité',
};

export const LANGUAGE_LABELS: Record<SiteLanguage, string> = { FR: 'français', AR: 'arabe' };
