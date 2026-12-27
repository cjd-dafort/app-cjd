import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

/** Classes communes des fiches à droite des listes (planches `BO-PC-Bureau*`). */
export const SHEET = {
  body: 'flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-[18px] py-3.5',
  footer: 'grid shrink-0 grid-cols-2 gap-2 border-t border-line-soft px-[18px] py-3',
  label: 'flex flex-col gap-0.5',
  caption: 'text-[13px] text-gray',
  field: 'h-9 w-full rounded-[9px] border border-field-line bg-white px-2.5 text-ink',
  button:
    'h-10 rounded-[10px] border border-button-line bg-white px-3.5 font-medium text-navy hover:bg-sand aria-disabled:opacity-50',
  primary: 'h-10 rounded-[10px] bg-gold px-3 font-bold text-navy aria-disabled:opacity-50',
  pair: 'grid grid-cols-2 gap-2',
  danger: 'min-h-9 self-start font-medium text-error hover:underline',
};

/** Ce qu'une fiche rend après un enregistrement : le message, et de quoi l'annuler (SPEC 011.3). */
export interface Done {
  message: string;
  undo?: () => Promise<unknown>;
  /** Fiche à laisser ouverte ; `null` : la fermer. */
  open: string | null;
  /** Rien n'est encore enregistré : la liste n'est pas relue. */
  pending?: boolean;
}

/** Confirmation de suppression dans la fiche : le focus est sur le choix qui ne change rien. */
@Component({
  selector: 'bo-sheet-delete',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <div
      role="alertdialog"
      aria-labelledby="sheet-delete-title"
      aria-describedby="sheet-delete-text"
      class="flex min-h-0 flex-1 flex-col"
      (keydown.escape)="$event.stopPropagation(); back.emit()"
    >
      <div [class]="sheet.body">
        <h3 id="sheet-delete-title" class="text-[16px] font-semibold" style="font-family: inherit">
          Supprimer {{ name() }} ?
        </h3>
        <p id="sheet-delete-text" class="leading-normal">{{ text() }}</p>
      </div>
      <div [class]="sheet.footer">
        <button type="button" id="sheet-delete-back" [class]="sheet.button" (click)="back.emit()">
          Retour
        </button>
        <button
          type="button"
          id="sheet-delete-confirm"
          class="h-10 rounded-[10px] bg-error px-3 font-medium text-white"
          [attr.aria-disabled]="busy() || null"
          (click)="confirm.emit()"
        >
          Supprimer
        </button>
      </div>
    </div>
  `,
})
export class SheetDelete {
  readonly name = input.required<string>();
  readonly text = input.required<string>();
  readonly busy = input(false);
  readonly back = output<void>();
  readonly confirm = output<void>();
  protected readonly sheet = SHEET;
  protected readonly asked = signal(false);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(
      () => host.nativeElement.querySelector<HTMLElement>('#sheet-delete-back')?.focus(),
      {
        injector: inject(Injector),
      },
    );
  }
}
