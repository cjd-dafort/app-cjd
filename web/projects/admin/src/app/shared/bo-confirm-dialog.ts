import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

/**
 * Confirmation avant publication (SPEC 004 : arabe incomplet ; SPEC 005 : chiffres à confirmer) : élément `<dialog>`
 * natif, donc focus piégé, Échap qui ferme et fond inerte. À l'ouverture le focus va sur le bouton de confirmation ; à la
 * fermeture (Échap, annulation) il revient à ce qui a ouvert la boîte, ou à `returnFocusId`.
 */
@Component({
  selector: 'bo-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      [id]="dialogId()"
      [attr.aria-labelledby]="dialogId() + '-title'"
      [attr.aria-describedby]="dialogId() + '-text'"
      class="m-auto w-[calc(100%-2rem)] max-w-md rounded-card border border-line bg-white p-5 text-ink backdrop:bg-navy/50"
      (close)="closed()"
    >
      @if (isOpen()) {
        <h2 [id]="dialogId() + '-title'" class="font-heading text-[20px] font-extrabold">
          {{ heading() }}
        </h2>
        <div [id]="dialogId() + '-text'" class="mt-2 text-gray"><ng-content /></div>
        <div class="mt-4 flex flex-col gap-2">
          <button
            [id]="confirmId()"
            type="button"
            class="min-h-12 rounded-field bg-gold px-4 text-base font-bold text-navy"
            (click)="confirm.emit()"
          >
            {{ confirmLabel() }}
          </button>
          <button
            [id]="cancelId()"
            type="button"
            class="min-h-12 rounded-field border border-navy bg-white px-4 text-base font-bold text-navy"
            (click)="cancel.emit()"
          >
            {{ cancelLabel() }}
          </button>
        </div>
      }
    </dialog>
  `,
})
export class BoConfirmDialog {
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private trigger: HTMLElement | null = null;
  /** Vrai quand la fermeture est demandée par l'écran (il gère lui-même le focus ensuite). */
  private closingByScreen = false;

  readonly dialogId = input.required<string>();
  readonly heading = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly confirmId = input.required<string>();
  readonly cancelLabel = input.required<string>();
  readonly cancelId = input.required<string>();
  /** Cible du focus à la fermeture si l'élément déclencheur n'est pas connu (Safari ne focalise pas un bouton cliqué). */
  readonly returnFocusId = input<string | null>(null);
  readonly confirm = output<void>();
  readonly cancel = output<void>();

  readonly isOpen = signal(false);

  open(): void {
    const active = document.activeElement;
    this.trigger = active instanceof HTMLElement && active !== document.body ? active : null;
    this.isOpen.set(true);
    afterNextRender(
      () => {
        const dialog = this.dialog().nativeElement;
        if (!dialog.open) {
          typeof dialog.showModal === 'function'
            ? dialog.showModal()
            : dialog.setAttribute('open', '');
        }
        document.getElementById(this.confirmId())?.focus();
      },
      { injector: this.injector },
    );
  }

  /** Ferme sans rendre le focus : l'écran le place lui-même (ex. sur un champ à compléter). */
  close(): void {
    this.closingByScreen = true;
    this.isOpen.set(false);
    const dialog = this.dialog().nativeElement;
    if (dialog.open) {
      typeof dialog.close === 'function' ? dialog.close() : dialog.removeAttribute('open');
    }
    this.closingByScreen = false;
  }

  /** Échap ou fermeture native : le focus revient à ce qui a ouvert la boîte. */
  protected closed(): void {
    if (this.closingByScreen || !this.isOpen()) {
      return;
    }
    this.isOpen.set(false);
    const returnId = this.returnFocusId();
    const target = this.trigger ?? (returnId ? document.getElementById(returnId) : null);
    afterNextRender(() => target?.focus(), { injector: this.injector });
  }
}
