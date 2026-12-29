import { Component, input } from '@angular/core';

export interface ListMessage {
  text: string;
  failed: boolean;
}

/**
 * Résultat d'une action groupée au-dessus d'une liste. Les zones `status` et `alert` restent dans la page : leur texte
 * est ainsi annoncé à son arrivée.
 */
@Component({
  selector: 'bo-list-notice',
  host: { class: 'block shrink-0 empty:hidden' },
  template: `<div role="status" class="empty:hidden">
      @if (notice(); as n) {
        @if (!n.failed) {
          <p class="rounded-field bg-success-bg p-3 text-success">{{ n.text }}</p>
        }
      }
    </div>
    <div role="alert" class="empty:hidden">
      @if (notice(); as n) {
        @if (n.failed) {
          <p class="rounded-field bg-error-bg p-3 text-error">{{ n.text }}</p>
        }
      }
    </div>`,
})
export class BoListNotice {
  readonly notice = input.required<ListMessage | null>();
}
