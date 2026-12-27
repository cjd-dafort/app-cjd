import { TestBed } from '@angular/core/testing';
import { UndoToast, restoreFocus } from './undo-toast';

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

describe('restoreFocus (après « Annuler »)', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  const restore = (html: string) => {
    vi.useFakeTimers();
    document.body.innerHTML = html;
    restoreFocus();
    vi.runAllTimers();
    return document.activeElement!.id;
  };

  it('rend le focus à la liste plutôt qu’à la page', () => {
    expect(
      restore('<div id="content" tabindex="-1"><ui-data-list><section id="list" tabindex="-1">'),
    ).toBe('list');
  });

  it('préfère le titre de la fiche ouverte', () => {
    expect(
      restore('<h2 id="detail-title" tabindex="-1"></h2><div id="content" tabindex="-1">'),
    ).toBe('detail-title');
  });

  it('ne déplace pas un focus déjà placé', () => {
    vi.useFakeTimers();
    document.body.innerHTML = '<button id="other"></button><div id="content" tabindex="-1"></div>';
    document.getElementById('other')!.focus();
    restoreFocus();
    vi.runAllTimers();

    expect(document.activeElement!.id).toBe('other');
  });
});
