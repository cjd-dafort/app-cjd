import { PublicImage } from 'ui';

/**
 * Bureau, partenaires et publics à afficher (specs/007-bureau-partenaires/contracts/team-api.yaml). Un champ vide dans
 * la langue demandée est `null` : jamais de repli sur l'autre langue.
 */
export interface TeamMember {
  id: string;
  name: string;
  role: string | null;
  portrait: PublicImage | null;
}

export interface TeamPartner {
  id: string;
  name: string;
  logo: PublicImage | null;
  link: string | null;
}

export interface TeamAudience {
  key: 'PUBLIC' | 'NGO' | 'COMPANY' | 'INSTITUTION';
  title: string | null;
  text: string | null;
}

export interface TeamDisplay {
  members: TeamMember[];
  partners: TeamPartner[];
  audiences: TeamAudience[];
}

/** Rien de publié (API injoignable) : les sections affichent un repère. */
export const TEAM_EMPTY: TeamDisplay = { members: [], partners: [], audiences: [] };

/** Initiales d'un nom (deux premiers mots) pour un membre sans portrait. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0].toLocaleUpperCase())
    .join('');
}
