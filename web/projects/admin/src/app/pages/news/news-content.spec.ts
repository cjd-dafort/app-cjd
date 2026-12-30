import { NewsValues, blockedReason, complete, fingerprint, previewCard } from './news-content';

const pair = (fr = '', ar = '') => ({ fr, ar });
const values = (over: Partial<NewsValues> = {}): NewsValues => ({
  displayDate: '2026-08-24',
  scheduledFor: '',
  title: pair('Rentrée'),
  summary: pair('Résumé'),
  body: pair('Texte'),
  ...over,
});

describe('Règles de l’éditeur d’actualité (SPEC 010.2)', () => {
  it('un brouillon ne demande que le titre français (US1-2)', () => {
    const draft = values({ summary: pair(), body: pair() });
    expect(blockedReason(draft, 'DRAFT', false, true)).toBeNull();
    expect(blockedReason(values({ title: pair(' ', 'عنوان') }), 'DRAFT', true, true)).toBe(
      'Titre manquant',
    );
  });

  it('programmer ou publier demande résumé, texte et photo en français (US1-3)', () => {
    for (const mode of ['SCHEDULED', 'PUBLISHED'] as const) {
      expect(blockedReason(values({ body: pair() }), mode, true, true)).toBe('Français incomplet');
      expect(blockedReason(values({ summary: pair() }), mode, true, true)).toBe(
        'Français incomplet',
      );
      expect(blockedReason(values(), mode, false, true)).toBe('Photo manquante');
      expect(blockedReason(values(), mode, true, true)).toBeNull();
    }
  });

  it('rien à faire : « Aucune modification » (US1-5)', () => {
    expect(blockedReason(values(), 'DRAFT', true, false)).toBe('Aucune modification');
  });

  it('les espaces superflus ne comptent pas comme une modification', () => {
    expect(fingerprint(values({ title: pair('Rentrée  ') }), null, 'DRAFT')).toBe(
      fingerprint(values(), null, 'DRAFT'),
    );
    expect(fingerprint(values(), 'm1', 'DRAFT')).not.toBe(fingerprint(values(), null, 'DRAFT'));
  });

  it('arabe incomplet tant qu’un texte arabe manque (US1-4)', () => {
    expect(complete(values(), 'ar')).toBe(false);
    expect(complete(values(), 'fr')).toBe(true);
  });

  it('la carte suit la langue, avec un repère à la place d’un texte vide (US1-1)', () => {
    expect(previewCard(values(), null, 'fr').date).toBe('24 août 2026');
    expect(previewCard(values(), null, 'ar').title).toBe('[العنوان]');
  });
});
