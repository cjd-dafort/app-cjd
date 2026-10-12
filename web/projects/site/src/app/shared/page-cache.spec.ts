import { describe, expect, it } from 'vitest';
import { isCacheablePage } from './page-cache';

describe('isCacheablePage (FR-015)', () => {
  const none = new Headers();

  it('accepte /fr et /ar rendus avec succès', () => {
    expect(isCacheablePage('/fr', 200, none)).toBe(true);
    expect(isCacheablePage('/ar/', 200, none)).toBe(true);
    expect(isCacheablePage('/fr?x=1', 200, none)).toBe(true);
  });

  it('refuse un échec, une page inconnue, ou une page qui a déjà sa politique', () => {
    expect(isCacheablePage('/fr', 503, none)).toBe(false);
    expect(isCacheablePage('/fr', 404, none)).toBe(false);
    expect(isCacheablePage('/de', 200, none)).toBe(false);
    expect(isCacheablePage('/fr/autre', 200, none)).toBe(false);
    expect(isCacheablePage('/fr', 200, new Headers({ 'Cache-Control': 'no-store' }))).toBe(false);
  });
});
