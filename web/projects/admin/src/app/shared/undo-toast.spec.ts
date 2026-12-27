import { TestBed } from '@angular/core/testing';
import { UndoToast } from './undo-toast';

describe('UndoToast', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const service = () => TestBed.inject(UndoToast);

  it('propose « Annuler » pendant 8 secondes', () => {
    const toast = service();
    toast.show('Dépense validée.', () => undefined);

    vi.advanceTimersByTime(7999);
    expect(toast.undoable()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(toast.message()).toBeNull();
  });

  it('n’annule qu’une fois, et le nouveau message remplace l’ancien', () => {
    const toast = service();
    const first = vi.fn();
    const second = vi.fn();
    toast.show('Un', first);
    toast.show('Deux', second);

    toast.runUndo();
    toast.runUndo();

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('suspend le décompte tant que le message a le focus', () => {
    const toast = service();
    toast.show('Dépense validée.', () => undefined);
    vi.advanceTimersByTime(5000);

    toast.hold(true);
    vi.advanceTimersByTime(20_000);
    expect(toast.message()).not.toBeNull();

    toast.hold(false);
    vi.advanceTimersByTime(3000);
    expect(toast.message()).toBeNull();
  });
});
