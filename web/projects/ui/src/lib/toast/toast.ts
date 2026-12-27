import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Message bref en bas d'écran, avec une action facultative (« Annuler », SPEC 011.3). La zone `status` reste dans la
 * page : un lecteur d'écran n'annonce pas une zone créée avec son texte. Le survol et le focus sont signalés pour que
 * l'écran suspende le décompte.
 */
@Component({
  selector: 'ui-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status" aria-live="polite" class="flex justify-center">
      @if (message(); as text) {
        <div
          class="ui-toast pointer-events-auto flex min-h-12 w-full items-center justify-between gap-3.5 rounded-xl bg-ink py-1 ps-4.5 pe-2 text-[14px] text-white shadow-lg lg:w-auto"
          (pointerenter)="hold.emit(true)"
          (pointerleave)="hold.emit(false)"
          (focusin)="hold.emit(true)"
          (focusout)="hold.emit(false)"
        >
          <span class="min-w-0 py-2">{{ text }}</span>
          @if (actionLabel(); as label) {
            <button
              type="button"
              class="min-h-11 shrink-0 rounded-lg border border-gold px-3 font-semibold text-gold lg:min-h-8"
              (click)="action.emit()"
            >
              {{ label }}
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .ui-toast {
      animation: ui-toast-in 240ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes ui-toast-in {
      from {
        opacity: 0.3;
        transform: translateY(10px);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .ui-toast {
        animation: none;
      }
    }
  `,
})
export class UiToast {
  readonly message = input<string | null>(null);
  readonly actionLabel = input<string | null>(null);
  readonly action = output<void>();
  readonly hold = output<boolean>();
}
