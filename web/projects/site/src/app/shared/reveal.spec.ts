import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Reveal } from './reveal';

@Component({ imports: [Reveal], template: '<div cjdReveal id="target">x</div>' })
class Host {}

class FakeObserver {
  static last: FakeObserver;
  constructor(readonly callback: (entries: { isIntersecting: boolean }[]) => void) {
    FakeObserver.last = this;
  }
  observe = vi.fn();
  disconnect = vi.fn();
}

function mockWindow(reduce: boolean, top: number): void {
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: reduce })),
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top,
  } as DOMRect);
}

async function render(): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture.nativeElement.querySelector('#target');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('cjdReveal', () => {
  it('masque un élément sous la ligne de flottaison puis le révèle à son entrée dans la fenêtre', async () => {
    mockWindow(false, window.innerHeight + 400);
    const target = await render();
    expect(target.classList.contains('cjd-pending')).toBe(true);
    FakeObserver.last.callback([{ isIntersecting: true }]);
    expect(target.classList.contains('cjd-pending')).toBe(false);
    expect(target.classList.contains('cjd-in')).toBe(true);
  });

  it('ne cache rien quand l’appareil demande de réduire les animations', async () => {
    mockWindow(true, window.innerHeight + 400);
    const target = await render();
    expect(target.classList.contains('cjd-pending')).toBe(false);
  });

  it('ne cache pas un élément déjà visible', async () => {
    mockWindow(false, 10);
    const target = await render();
    expect(target.classList.contains('cjd-pending')).toBe(false);
  });

  it('ne cache rien sans IntersectionObserver', async () => {
    mockWindow(false, window.innerHeight + 400);
    vi.stubGlobal('IntersectionObserver', undefined);
    const target = await render();
    expect(target.classList.contains('cjd-pending')).toBe(false);
  });
});
