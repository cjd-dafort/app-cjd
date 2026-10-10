import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CountUp, Slam, countable } from './count-up';

@Component({
  imports: [CountUp, Slam],
  template: `<span id="n" [cjdCountUp]="42">42</span><span id="s" cjdSlam>0 %</span>`,
})
class Host {}

describe('countable', () => {
  it('compte la partie entière de tête d’une valeur', () => {
    expect(countable('14 %')).toEqual({ number: 14, rest: ' %' });
    expect(countable('120')).toEqual({ number: 120, rest: '' });
  });

  it('ne compte ni zéro ni une valeur non numérique', () => {
    expect(countable('0 %')).toBeNull();
    expect(countable('×2')).toBeNull();
    expect(countable('')).toBeNull();
  });
});

describe('CountUp et Slam', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('mouvement réduit : la valeur finale reste affichée, aucune animation (FR-015)', async () => {
    const observe = vi.fn();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe = observe;
        disconnect() {}
      },
    );
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#n')?.textContent).toBe('42');
    expect(root.querySelector('#s')?.classList.contains('cjd-slam')).toBe(false);
    expect(observe).not.toHaveBeenCalled();
  });

  it('à l’entrée à l’écran : compte depuis 0 jusqu’à la valeur, et le chiffre nul reçoit l’effet d’impact', async () => {
    const callbacks: ((entries: { isIntersecting: boolean }[]) => void)[] = [];
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
          callbacks.push(cb);
        }
        observe() {}
        disconnect() {}
      },
    );
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    callbacks.forEach((cb) => cb([{ isIntersecting: true }]));

    expect(root.querySelector('#s')?.classList.contains('cjd-slam')).toBe(true);
    expect(root.querySelector('#n')?.textContent).toBe('0');
    // Le planificateur d'Angular utilise aussi requestAnimationFrame : l'image du compteur est la dernière demandée.
    frames.at(-1)!(performance.now() + 10_000); // fin de l'animation
    expect(root.querySelector('#n')?.textContent).toBe('42');
  });
});
