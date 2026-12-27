import { vi } from 'vitest';

/** jsdom n'a pas de `matchMedia` : on simule la requête « 1024 px et plus ». À défaire par `vi.unstubAllGlobals()`. */
export function simulateScreen(wide: boolean): void {
  vi.stubGlobal('matchMedia', () => ({
    matches: wide,
    media: '(min-width: 64rem)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}
