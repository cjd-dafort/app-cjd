import { PublicTransparency } from './transparency.models';

/** Synthèse de test (montants et textes fictifs, propres aux tests). */
export function publicTransparency(partial: Partial<PublicTransparency> = {}): PublicTransparency {
  return {
    year: 2025,
    label: '2025-2026',
    publishedOn: '2026-09-15',
    preview: false,
    income: {
      total: 760000,
      parts: [
        { label: 'Dons', amount: 412000, percent: 54 },
        { label: 'Subventions', amount: 250000, percent: 33 },
        { label: 'Cotisations', amount: 98000, percent: 13 },
      ],
    },
    expenses: {
      total: 578000,
      parts: [
        { label: 'Cours et fournitures', amount: 318000, percent: 55 },
        { label: 'Fonctionnement', amount: 260000, percent: 45 },
      ],
    },
    directShare: 83,
    remaining: 182000,
    funders: [
      { name: 'Bailleur A', logoUrl: '/media/logo-a.webp' },
      { name: 'Bailleur B', logoUrl: null },
    ],
    donationCount: 27,
    texts: {
      intro: 'Texte d’introduction 2025-2026.',
      directShare: 'texte après le pourcentage.',
      remaining: 'texte après le montant restant.',
      remainingNone: 'texte sans montant restant.',
    },
    languages: ['fr', 'ar'],
    ...partial,
  };
}
