/** Types alignés sur specs/008-site-public/contracts/about-api.yaml. */
export interface Bilingual {
  fr: string | null;
  ar: string | null;
}

export interface AboutMissionData {
  label: Bilingual;
}

export interface AboutAdmin {
  version: number;
  title: Bilingual;
  presentation: Bilingual;
  vision: Bilingual;
  actionArea: Bilingual;
  missions: AboutMissionData[];
  /** Champs arabes vides alors que le français est rempli. */
  missingArabicFields: number;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface AboutInput {
  version: number;
  title: { fr: string; ar: string };
  presentation: { fr: string; ar: string };
  vision: { fr: string; ar: string };
  actionArea: { fr: string; ar: string };
  missions: { label: { fr: string; ar: string } }[];
}

/** Limites de longueur, identiques à celles de l'API (data-model.md). */
export const ABOUT_LIMITS = {
  title: 90,
  presentation: 400,
  vision: 220,
  actionArea: 80,
  mission: 80,
  missions: 8,
} as const;
