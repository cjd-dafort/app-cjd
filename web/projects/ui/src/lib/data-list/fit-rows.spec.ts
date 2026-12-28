import { DEFAULT_ROWS, fitRows, watchFit } from './fit-rows';

describe('Lignes « Auto » (SPEC 011.2)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('compte les lignes entières de 44 px, jamais moins de 3', () => {
    expect(fitRows(191 + 44 * 8)).toBe(8);
    expect(fitRows(191 + 44 * 9 - 1)).toBe(8);
    expect(fitRows(100)).toBe(3);
  });

  it('sans mesure possible, une page ordinaire', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const changed = vi.fn();
    watchFit(document.createElement('div'), changed);
    expect(changed).toHaveBeenCalledWith(DEFAULT_ROWS);
  });

  it('suit la hauteur et ne prévient que si le nombre change', () => {
    let resize = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const element = document.createElement('div');
    let height = 191 + 44 * 8;
    Object.defineProperty(element, 'clientHeight', { get: () => height });
    const changed = vi.fn();
    watchFit(element, changed);
    resize();
    height += 10;
    resize();
    expect(changed.mock.calls).toEqual([[8]]);
    height += 44;
    resize();
    height = 0; // masquée : la mesure précédente reste
    resize();
    expect(changed.mock.calls).toEqual([[8], [9]]);
  });
});
