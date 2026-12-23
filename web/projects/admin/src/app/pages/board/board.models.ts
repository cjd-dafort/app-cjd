/** Types alignés sur specs/007-bureau-partenaires/contracts/team-api.yaml. */
export interface Role {
  fr: string | null;
  ar: string | null;
}

export type MemberStatus = 'ACTIVE' | 'FORMER';

export interface BoardMember {
  id: string;
  version: number;
  name: string;
  role: Role;
  portraitId: string | null;
  portraitSrc: string | null;
  status: MemberStatus;
  position: number;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface BoardMemberInput {
  /** Absente à la création. */
  version?: number;
  name: string;
  role: { fr: string; ar: string };
  portraitId: string | null;
}

export interface Partner {
  id: string;
  version: number;
  name: string;
  logoId: string;
  logoSrc: string | null;
  link: string | null;
  visible: boolean;
  position: number;
  updatedBy: string | null;
  updatedAt: string | null;
  /** Subventions rattachées (SPEC 007.2) ; les intitulés ne sont envoyés qu'aux administrateurs. */
  funding: { funded: boolean; grantTitles: string[] };
}

export interface PartnerInput {
  version?: number;
  name: string;
  logoId: string | null;
  link: string;
  visible: boolean;
}

export type AudienceKey = 'PUBLIC' | 'NGO' | 'COMPANY' | 'INSTITUTION';

export interface Audience {
  key: AudienceKey;
  version: number;
  title: Role;
  text: Role;
  missingArabicFields: number;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface AudienceInput {
  version: number;
  title: { fr: string; ar: string };
  text: { fr: string; ar: string };
}

/** Libellés français des quatre publics (lignes fixes). */
export const AUDIENCE_LABELS: Record<AudienceKey, string> = {
  PUBLIC: 'Grand public et diaspora',
  NGO: 'ONG et bailleurs de fonds',
  COMPANY: 'Entreprises privées',
  INSTITUTION: 'Institutions publiques',
};
