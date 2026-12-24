import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FONTS_KEY, loadFonts } from './load-fonts';

describe('loadFonts', () => {
  const faces = () =>
    [...document.querySelectorAll('style')].filter((s) => s.textContent?.includes('Readex Pro'));

  beforeEach(() => localStorage.removeItem(FONTS_KEY));
  afterEach(() => localStorage.removeItem(FONTS_KEY));

  function app(): { ref: ApplicationRef; stable: () => void } {
    let stable!: () => void;
    const ref = TestBed.inject(ApplicationRef);
    vi.spyOn(ref, 'whenStable').mockReturnValue(new Promise<void>((done) => (stable = done)));
    return { ref, stable };
  }

  it('première visite : attend l’affichage de l’écran, puis charge et retient les polices', async () => {
    const { ref, stable } = app();
    const done = loadFonts(ref);
    await new Promise((next) => setTimeout(next, 20));
    expect(faces()).toHaveLength(0);

    stable();
    await done;
    expect(faces()).toHaveLength(1);
    expect(localStorage.getItem(FONTS_KEY)).toBe('1');
  });

  it('visite suivante : charge sans attendre', async () => {
    localStorage.setItem(FONTS_KEY, '1');
    const { ref } = app();
    await loadFonts(ref);
    expect(ref.whenStable).not.toHaveBeenCalled();
    expect(faces()).toHaveLength(1);
  });
});
