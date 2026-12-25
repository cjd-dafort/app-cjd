import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import { UiIcon } from 'ui';

/**
 * Feuille de formulaire du backoffice : élément `<dialog>` natif (focus piégé, Échap qui ferme, fond inerte, focus rendu
 * à l'élément déclencheur). Plein écran au téléphone, boîte centrée sur ordinateur. L'écran la pilote par `open` et
 * apprend la fermeture (Échap, bouton) par `closed`.
 */
@Component({
  selector: 'bo-form-dialog',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      [id]="dialogId()"
      [attr.aria-labelledby]="dialogId() + '-title'"
      class="w-full max-w-none overflow-y-auto bg-white p-0 text-ink lg:m-auto lg:max-h-[90dvh] lg:max-w-xl lg:rounded-card lg:border lg:border-line"
      [class]="
        sheet()
          ? 'max-lg:mx-0 max-lg:mb-0 max-lg:mt-auto max-lg:max-h-[92dvh] max-lg:rounded-t-[22px] backdrop:bg-ink/45'
          : 'm-auto max-h-dvh backdrop:bg-navy/50 max-lg:h-dvh'
      "
      (close)="closed.emit()"
    >
      @if (open()) {
        <div class="flex flex-col gap-4 p-4 lg:p-6" [class.max-lg:min-h-full]="!sheet()">
          <div class="flex items-center justify-between gap-3">
            <h2
              [id]="dialogId() + '-title'"
              class="font-heading"
              [class]="sheet() ? 'text-lg font-bold' : 'text-[22px] font-extrabold'"
            >
              {{ heading() }}
            </h2>
            @if (sheet()) {
              <button
                type="button"
                [id]="dialogId() + '-close'"
                aria-label="Fermer la fenêtre"
                class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sand text-navy"
                (click)="closed.emit()"
              >
                <ui-icon name="close" [size]="20" />
              </button>
            } @else {
              <button
                type="button"
                [id]="dialogId() + '-close'"
                aria-label="Fermer la fenêtre"
                class="min-h-11 rounded-field border border-navy bg-white px-4 text-base font-semibold text-navy"
                (click)="closed.emit()"
              >
                Fermer
              </button>
            }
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
  /** Au téléphone : feuille ancrée en bas (coins hauts arrondis, fond assombri) et croix de fermeture. */
  readonly sheet = input(false);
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
