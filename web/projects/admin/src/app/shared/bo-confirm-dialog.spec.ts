import { Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { BoConfirmDialog } from './bo-confirm-dialog';

@Component({
  imports: [BoConfirmDialog],
  template: `<button id="trigger" type="button">Publier</button>
    <bo-confirm-dialog
      dialogId="d"
      heading="Avant de publier"
      confirmLabel="Publier quand même"
      confirmId="ok"
      cancelLabel="Revenir"
      cancelId="ko"
      returnFocusId="trigger"
      (confirm)="confirmed = confirmed + 1"
      (cancel)="cancelled = cancelled + 1"
      ><p>Texte</p></bo-confirm-dialog
    >`,
})
class Host {
  readonly dialog = viewChild.required(BoConfirmDialog);
  confirmed = 0;
  cancelled = 0;
}

async function settle(fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) {
  await new Promise((r) => setTimeout(r, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('BoConfirmDialog', () => {
  it('s’ouvre, place le focus sur la confirmation et émet les choix', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    document.body.appendChild(root);

    fixture.componentInstance.dialog().open();
    await settle(fixture);

    const dialog = root.querySelector('#d') as HTMLDialogElement;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.getAttribute('aria-labelledby')).toBe('d-title');
    expect(root.querySelector('#d-title')?.textContent).toContain('Avant de publier');
    expect(document.activeElement?.id).toBe('ok');
    await verifyAccessibility(root);

    (root.querySelector('#ok') as HTMLButtonElement).click();
    (root.querySelector('#ko') as HTMLButtonElement).click();
    expect(fixture.componentInstance.confirmed).toBe(1);
    expect(fixture.componentInstance.cancelled).toBe(1);
    root.remove();
  });

  it('fermée par Échap (événement close), rend le focus au déclencheur', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    document.body.appendChild(root);
    (root.querySelector('#trigger') as HTMLButtonElement).focus();

    fixture.componentInstance.dialog().open();
    await settle(fixture);
    const dialog = root.querySelector('#d') as HTMLDialogElement;
    dialog.removeAttribute('open');
    dialog.dispatchEvent(new Event('close'));
    await settle(fixture);

    expect(document.activeElement?.id).toBe('trigger');
    expect(root.querySelector('#ok')).toBeNull();
    root.remove();
  });

  it('close() ferme sans déplacer le focus', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    fixture.componentInstance.dialog().open();
    await settle(fixture);
    fixture.componentInstance.dialog().close();
    await settle(fixture);

    expect(fixture.componentInstance.dialog().isOpen()).toBe(false);
  });
});
