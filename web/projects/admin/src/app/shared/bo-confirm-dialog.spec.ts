import { Component, signal, viewChild } from '@angular/core';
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
      initialFocus="confirm"
      returnFocusId="trigger"
      [busy]="busy()"
      (confirm)="confirmed = confirmed + 1"
      (cancel)="cancelled = cancelled + 1"
      ><p>Texte</p></bo-confirm-dialog
    >`,
})
class Host {
  readonly dialog = viewChild.required(BoConfirmDialog);
  readonly busy = signal(false);
  confirmed = 0;
  cancelled = 0;
}

async function settle(fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) {
  await new Promise((r) => setTimeout(r, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('BoConfirmDialog', () => {
  it('Échap ferme la boîte au repos, pas pendant un envoi', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.dialog().open();
    await settle(fixture);
    const escape = () => {
      const event = new Event('cancel', { cancelable: true });
      root.querySelector('#d')!.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(escape()).toBe(false);

    fixture.componentInstance.busy.set(true);
    fixture.detectChanges();
    expect(escape()).toBe(true);
    (root.querySelector('#ok') as HTMLButtonElement).click();
    (root.querySelector('#ko') as HTMLButtonElement).click();
    expect(fixture.componentInstance.confirmed).toBe(0);
    expect(fixture.componentInstance.cancelled).toBe(0);
  });

  it('publication (`initialFocus="confirm"`) : focus sur la confirmation, et émet les choix', async () => {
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

  describe('focus initial et ordre des boutons (SPEC 027)', () => {
    @Component({
      imports: [BoConfirmDialog],
      template: `<bo-confirm-dialog
        dialogId="p"
        heading="Quitter sans enregistrer ?"
        confirmLabel="Quitter"
        confirmId="p-ok"
        cancelLabel="Rester"
        cancelId="p-ko"
        [sheet]="sheet()"
        ><p>Texte</p></bo-confirm-dialog
      >`,
    })
    class PlainHost {
      readonly dialog = viewChild.required(BoConfirmDialog);
      readonly sheet = signal(false);
    }

    async function openPlain(sheet: boolean) {
      const fixture = TestBed.createComponent(PlainHost);
      fixture.componentInstance.sheet.set(sheet);
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      document.body.appendChild(root);
      fixture.componentInstance.dialog().open();
      await settle(fixture);
      return root;
    }
    const buttonIds = (root: HTMLElement) =>
      Array.from(root.querySelectorAll('button'), (b) => b.id).filter((id) => id !== 'p-ko-close');

    it('sans indication, le focus va sur le bouton qui ne change rien (FR-005)', async () => {
      const root = await openPlain(false);
      expect(document.activeElement?.id).toBe('p-ko');
      root.remove();
    });

    it('boîte empilée : confirmation puis annulation, comme à l’écran (FR-007)', async () => {
      const root = await openPlain(false);
      expect(buttonIds(root)).toEqual(['p-ok', 'p-ko']);
      root.remove();
    });

    it('feuille : annulation puis confirmation, sans ordre visuel inversé (FR-007)', async () => {
      const root = await openPlain(true);
      expect(buttonIds(root)).toEqual(['p-ko', 'p-ok']);
      expect(root.innerHTML).not.toMatch(/\border-\d|row-reverse/);
      root.remove();
    });
  });

  describe('variante suppression (SPEC 006.2)', () => {
    @Component({
      imports: [BoConfirmDialog],
      template: `<bo-confirm-dialog
        dialogId="s"
        heading="Supprimer cette action ?"
        confirmLabel="Supprimer"
        confirmLabelWide="Supprimer l’action"
        tone="danger"
        [sheet]="true"
        confirmId="s-ok"
        cancelLabel="Annuler"
        cancelId="s-ko"
        (cancel)="cancelled = cancelled + 1"
        ><p>Texte</p></bo-confirm-dialog
      >`,
    })
    class SheetHost {
      readonly dialog = viewChild.required(BoConfirmDialog);
      cancelled = 0;
    }

    async function opened() {
      const fixture = TestBed.createComponent(SheetHost);
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      document.body.appendChild(root);
      fixture.componentInstance.dialog().open();
      await settle(fixture);
      return { fixture, root };
    }

    it('confirmation en rouge, feuille en bas sous 1024 px, deux libellés selon la largeur', async () => {
      const { root } = await opened();
      const confirm = root.querySelector('#s-ok') as HTMLElement;
      expect(confirm.className).toContain('bg-error');
      expect(confirm.className).not.toContain('bg-gold');
      expect(confirm.querySelector('.lg\\:hidden')?.textContent).toBe('Supprimer');
      expect(confirm.querySelector('.hidden')?.textContent).toBe('Supprimer l’action');
      expect((root.querySelector('#s') as HTMLElement).className).toContain('mt-auto');
      expect(document.activeElement?.id).toBe('s-ko'); // suppression : focus sur « Annuler »
      root.remove();
    });

    it('la croix « Fermer » (ordinateur) annule comme le bouton « Annuler »', async () => {
      const { fixture, root } = await opened();
      (root.querySelector('#s-ko-close') as HTMLButtonElement).click();
      (root.querySelector('#s-ko') as HTMLButtonElement).click();
      expect(fixture.componentInstance.cancelled).toBe(2);
      await verifyAccessibility(root);
      root.remove();
    });

    it('par défaut la boîte reste celle de la publication (or, empilée, sans croix)', async () => {
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      document.body.appendChild(root);
      fixture.componentInstance.dialog().open();
      await settle(fixture);
      expect((root.querySelector('#ok') as HTMLElement).className).toContain('bg-gold');
      expect(root.querySelector('#ko-close')).toBeNull();
      root.remove();
    });
  });
});
