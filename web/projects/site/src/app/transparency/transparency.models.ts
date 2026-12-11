/** Synthèse publique de transparence, dans une langue (SPEC 015, `GET /api/public/transparency`). */
export interface TransparencyLine {
  label: string;
  amount: number;
  percent: number;
}

export interface PublicTransparency {
  year: number;
  label: string;
  publishedOn: string | null;
  preview: boolean;
  income: { total: number; parts: TransparencyLine[] };
  expenses: { total: number; parts: TransparencyLine[] };
  directShare: number;
  remaining: number;
  funders: { name: string; logoUrl: string | null }[];
  donationCount: number;
  texts: { intro: string; directShare: string; remaining: string; remainingNone: string };
  languages: ('fr' | 'ar')[];
}
