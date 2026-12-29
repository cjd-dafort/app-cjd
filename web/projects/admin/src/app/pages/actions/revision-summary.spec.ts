import { describe, expect, it } from 'vitest';
import { Revision } from './actions.models';
import {
  changeLabel,
  datedVersion,
  revisionDate,
  revisionSummary,
  revisionTitle,
} from './revision-summary';

function revision(over: Partial<Revision>): Revision {
  return {
    id: 'r',
    kind: 'SAVED',
    role: 'PAST',
    restorable: true,
    firstPublication: false,
    initial: false,
    restoredFromDate: null,
    createdAt: '2026-10-12T18:02:00Z',
    createdBy: 'Fatoumata N’Diaye',
    changes: [],
    content: { title: null, titleAr: null, hasPhoto: false, results: 0 },
    ...over,
  };
}

describe('revision-summary (SPEC 006.2, FR-005)', () => {
  it('nomme le champ et la langue', () => {
    expect(changeLabel({ field: 'title', language: 'ar', kind: 'ADDED', count: null })).toBe(
      'Texte arabe du titre ajouté',
    );
    expect(changeLabel({ field: 'place', language: 'fr', kind: 'MODIFIED', count: null })).toBe(
      'Texte français du lieu modifié',
    );
  });

  it('compte les chiffres', () => {
    expect(changeLabel({ field: 'results', language: null, kind: 'ADDED', count: 2 })).toBe(
      '2 chiffres ajoutés',
    );
    expect(changeLabel({ field: 'results', language: null, kind: 'REMOVED', count: 1 })).toBe(
      '1 chiffre supprimé',
    );
  });

  it('dit la photo, la date et la mise en avant', () => {
    expect(changeLabel({ field: 'photo', language: null, kind: 'MODIFIED', count: null })).toBe(
      'Photo remplacée',
    );
    expect(changeLabel({ field: 'featured', language: null, kind: 'ADDED', count: null })).toBe(
      'Action mise en avant',
    );
  });

  it('résume une version selon sa nature', () => {
    expect(revisionSummary(revision({ kind: 'CREATED' }))).toBe('Création de l’action');
    expect(revisionSummary(revision({ kind: 'PUBLISHED', firstPublication: true }))).toBe(
      'Première publication',
    );
    expect(revisionSummary(revision({ initial: true, kind: 'PUBLISHED' }))).toBe(
      'Version initiale (avant l’historique)',
    );
    expect(
      revisionSummary(revision({ kind: 'RESTORED', restoredFromDate: '2026-10-10T21:15:00Z' })),
    ).toMatch(/^Version du 10 oct\. 2026 à 21:15 restaurée$/);
    expect(
      revisionSummary(
        revision({
          changes: [
            { field: 'photo', language: null, kind: 'MODIFIED', count: null },
            { field: 'results', language: null, kind: 'ADDED', count: 2 },
          ],
        }),
      ),
    ).toBe('Photo remplacée · 2 chiffres ajoutés');
  });

  it('intitule la ligne', () => {
    expect(revisionTitle(revision({ role: 'WORKING' }))).toBe('Version de travail');
    expect(revisionTitle(revision({ kind: 'PUBLISHED', role: 'ONLINE' }))).toBe('Publiée');
    expect(revisionTitle(revision({ kind: 'CREATED' }))).toBe('Brouillon');
  });

  it('au-delà de trois changements : « et N autres modifications »', () => {
    const change = (field: string) => ({
      field,
      language: 'fr' as const,
      kind: 'MODIFIED' as const,
      count: null,
    });
    expect(
      revisionSummary(
        revision({ changes: ['title', 'place', 'description', 'shortNote', 'date'].map(change) }),
      ),
    ).toBe(
      'Texte français du titre modifié · Texte français du lieu modifié · Texte français de la description modifié · et 2 autres modifications',
    );
  });

  it('date relative : aujourd’hui, hier, sinon la date complète (heure de Nouakchott)', () => {
    const now = new Date('2026-12-22T12:00:00Z');
    expect(revisionDate('2026-12-22T09:40:00Z', now)).toBe('Aujourd’hui à 09:40');
    expect(revisionDate('2026-12-21T18:02:00Z', now)).toBe('Hier à 18:02');
    expect(revisionDate('2026-10-12T18:02:00Z', now)).toBe('12 oct. 2026 à 18:02');
  });

  it('phrase datée : correcte pour aujourd’hui, hier et toute autre date (SPEC 027, FR-010)', () => {
    const now = new Date('2026-12-22T12:00:00Z');
    expect(datedVersion('2026-12-22T09:40:00Z', now)).toBe('version d’aujourd’hui à 09:40');
    expect(datedVersion('2026-12-21T18:02:00Z', now)).toBe('version d’hier à 18:02');
    expect(datedVersion('2026-10-12T18:02:00Z', now)).toBe('version du 12 oct. 2026 à 18:02');
  });

  it('résumé d’une version restaurée d’hier (SPEC 027, FR-010)', () => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    expect(revisionSummary(revision({ kind: 'RESTORED', restoredFromDate: yesterday }))).toMatch(
      /^Version d’hier à \d{2}:\d{2} restaurée$/,
    );
  });
});
