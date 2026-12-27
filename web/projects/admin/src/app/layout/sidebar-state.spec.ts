import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SIDEBAR_COLLAPSED_KEY, SidebarState } from './sidebar-state';

describe('SidebarState (SPEC 026, FR-006)', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('est déplié par défaut', () => {
    expect(TestBed.inject(SidebarState).collapsed()).toBe(false);
  });

  it('relit l’état gardé dans le navigateur', () => {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, '1');
    expect(TestBed.inject(SidebarState).collapsed()).toBe(true);
  });

  it('une valeur inconnue vaut « déplié »', () => {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'peut-être');
    expect(TestBed.inject(SidebarState).collapsed()).toBe(false);
  });

  it('garde chaque bascule', () => {
    const state = TestBed.inject(SidebarState);
    state.toggle();
    expect(state.collapsed()).toBe(true);
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('1');
    state.toggle();
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('0');
  });

  it('fenêtre de 1300 px ou moins : réduit d’office, sans écraser le choix (SPEC 030, FR-003)', () => {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, '0');
    let listener: (event: { matches: boolean }) => void = () => undefined;
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: (_: string, follow: typeof listener) => (listener = follow),
      removeEventListener: () => undefined,
    }));
    const state = TestBed.inject(SidebarState);
    expect(state.collapsed()).toBe(true);
    state.toggle();
    expect(state.collapsed()).toBe(false);
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('0');
    listener({ matches: false });
    expect(state.collapsed()).toBe(false);
    listener({ matches: true });
    expect(state.collapsed()).toBe(true);
    vi.unstubAllGlobals();
  });

  it('stockage indisponible : déplié, et la bascule marche quand même', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('indisponible');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('indisponible');
    });
    const state = TestBed.inject(SidebarState);
    expect(state.collapsed()).toBe(false);
    state.toggle();
    expect(state.collapsed()).toBe(true);
  });
});
