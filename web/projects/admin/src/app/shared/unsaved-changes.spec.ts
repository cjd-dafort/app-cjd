import { TestBed } from '@angular/core/testing';
import { SessionService } from '../auth/session.service';
import { LeaveConfirm, unsavedChangesGuard } from './unsaved-changes';

describe('unsavedChangesGuard', () => {
  const session = { user: vi.fn((): object | null => ({})) };

  beforeEach(() => {
    session.user.mockReturnValue({});
    TestBed.configureTestingModule({ providers: [{ provide: SessionService, useValue: session }] });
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
