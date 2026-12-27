import { vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Type } from '@angular/core';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { BoardMember } from './board.models';

/** Membre du bureau d'essai (tests des SPEC 007 et 007.1). */
export const boardMember = (changes: Partial<BoardMember> = {}): BoardMember => ({
  id: 'b1',
  version: 4,
  name: 'Membre d’essai',
  role: { fr: 'Fonction d’essai', ar: 'وظيفة' },
  portraitId: null,
  portraitSrc: null,
  status: 'ACTIVE',
  position: 0,
  updatedBy: null,
  updatedAt: null,
  termYears: null,
  registryLink: { linked: false, member: null },
  ...changes,
});

/** Écran étroit ou large, session du rôle demandé, puis le composant prêt à recevoir ses entrées. */
export function prepare<T>(
  component: Type<T>,
  options: { role?: Role; wide?: boolean } = {},
): ComponentFixture<T> {
  vi.stubGlobal('matchMedia', () => ({
    matches: options.wide ?? false,
    media: '(min-width: 64rem)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  }));
  TestBed.configureTestingModule({
    imports: [component],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  TestBed.inject(SessionService).user.set({
    id: 'u1',
    name: 'Compte d’essai',
    initials: 'CE',
    role: options.role ?? 'ADMIN',
    hasPassword: true,
  });
  return TestBed.createComponent(component);
}
