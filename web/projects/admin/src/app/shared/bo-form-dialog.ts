import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * Feuille de formulaire du backoffice : élément `<dialog>` natif (focus piégé, Échap qui ferme, fond inerte, focus rendu
 * à l'élément déclencheur). Plein écran au téléphone, boîte centrée sur ordinateur. L'écran la pilote par `open` et
 * apprend la fermeture (Échap, bouton) par `closed`.
 */
@Component({
  selector: 'bo-form-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      [id]="dialogId()"
      [attr.aria-labelledby]="dialogId() + '-title'"
      class="m-auto max-h-dvh w-full max-w-none overflow-y-auto bg-white p-0 text-ink backdrop:bg-navy/50 max-lg:h-dvh lg:max-h-[90dvh] lg:max-w-xl lg:rounded-card lg:border lg:border-line"
      (close)="closed.emit()"
    >
      @if (open()) {
        <div class="flex flex-col gap-4 p-4 lg:p-6">
          <div class="flex items-center justify-between gap-3">
            <h2 [id]="dialogId() + '-title'" class="font-heading text-[22px] font-extrabold">
              {{ heading() }}
            </h2>
            <button
              type="button"
              [id]="dialogId() + '-close'"
              aria-label="Fermer la fenêtre"
              class="min-h-11 rounded-field border border-navy bg-white px-4 text-base font-semibold text-navy"
              (click)="closed.emit()"
            >
              Fermer
            </button>
          </div>
          <ng-content />
        </div>
      }
    </dialog>
  `,
})
export class BoFormDialog {
  readonly dialogId = input.required<string>();
  readonly heading = input.required<string>();
  readonly open = input(false);
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      if (this.open()) {
        if (!element.open) {
          typeof element.showModal === 'function'
            ? element.showModal()
            : element.setAttribute('open', '');
        }
      } else if (element.open) {
        typeof element.close === 'function' ? element.close() : element.removeAttribute('open');
      }
    });
  }
}
