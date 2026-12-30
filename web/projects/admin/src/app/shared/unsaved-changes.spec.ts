import { TestBed } from '@angular/core/testing';
import { RedirectCommand, RouterStateSnapshot, provideRouter } from '@angular/router';
import { SessionService } from '../auth/session.service';
import {
  LeaveConfirm,
  unsavedBeforeReplacing,
  unsavedChangesGuard,
  unsavedChildGuard,
  warnBeforeUnload,
} from './unsaved-changes';

describe('unsavedChangesGuard', () => {
  const session = { user: vi.fn((): object | null => ({})) };

  beforeEach(() => {
    session.user.mockReturnValue({});
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SessionService, useValue: session }],
    });
  });

  const guard = (dirty: boolean) =>
    TestBed.runInInjectionContext(() =>
      unsavedChangesGuard(
        { hasUnsavedChanges: () => dirty },
        null as never,
        null as never,
        null as never,
      ),
    );

  it('laisse partir sans question quand rien n’a changé', () => {
    expect(guard(false)).toBe(true);
    expect(TestBed.inject(LeaveConfirm).pending()).toBe(false);
  });

  it('attend la réponse quand la saisie a changé', async () => {
    const answer = guard(true) as Promise<boolean>;
    const confirm = TestBed.inject(LeaveConfirm);
    expect(confirm.pending()).toBe(true);

    confirm.reply(false);

    await expect(answer).resolves.toBe(false);
    expect(confirm.pending()).toBe(false);
  });

  it('ne retient pas une session expirée', () => {
    session.user.mockReturnValue(null);

    expect(guard(true)).toBe(true);
  });
});

describe('saisie surveillée hors d’une désactivation de route', () => {
  const session = { user: vi.fn((): object | null => ({})) };

  beforeEach(() => {
    session.user.mockReturnValue({});
    TestBed.configureTestingModule({ providers: [{ provide: SessionService, useValue: session }] });
  });

  const child = () =>
    TestBed.runInInjectionContext(() => unsavedChildGuard(null as never, null as never));

  it('demande avant qu’une route enfant remplace un écran modifié', async () => {
    const confirm = TestBed.inject(LeaveConfirm);
    expect(child()).toBe(true);

    TestBed.runInInjectionContext(() => confirm.watch(() => true));
    const answer = child() as Promise<boolean>;
    confirm.reply(true);

    await expect(answer).resolves.toBe(true);
  });

  it('fait confirmer la fermeture de l’onglet et compte la saisie pour la déconnexion', () => {
    let dirty = false;
    TestBed.runInInjectionContext(() => warnBeforeUnload(() => dirty));
    const leave = () => {
      const event = new Event('beforeunload', { cancelable: true });
      dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leave()).toBe(false);
    expect(TestBed.inject(LeaveConfirm).unsavedAnywhere()).toBe(false);

    dirty = true;

    expect(leave()).toBe(true);
    expect(TestBed.inject(LeaveConfirm).unsavedAnywhere()).toBe(true);
  });
});

describe('unsavedBeforeReplacing (SPEC 034, US2-5)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SessionService, useValue: { user: () => ({}) } }],
    });
  });

  const resolve = () =>
    TestBed.runInInjectionContext(() =>
      unsavedBeforeReplacing(null as never, { url: '/messages/b' } as RouterStateSnapshot),
    );

  it('laisse passer sans saisie en cours', () => {
    expect(resolve()).toBe(true);
  });

  it('avec une note modifiée, « Retour » demande ; « Continuer » revient à l’adresse quittée', async () => {
    const confirm = TestBed.inject(LeaveConfirm);
    TestBed.runInInjectionContext(() => confirm.watch(() => true));
    const answer = resolve() as Promise<unknown>;
    expect(confirm.pending()).toBe(true);

    confirm.reply(false);

    await expect(answer).resolves.toBeInstanceOf(RedirectCommand);
  });
});
