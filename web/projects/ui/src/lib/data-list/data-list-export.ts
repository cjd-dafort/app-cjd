import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { UiIcon } from '../icon/icon';
import { ListExportFormat } from './data-list.models';

const NUMBER = new Intl.NumberFormat('fr-FR');

export interface ListExportChoice {
  key: ListExportFormat;
  label: string;
}

export const EXPORT_CHOICES: ListExportChoice[] = [
  { key: 'xlsx', label: 'Excel (.xlsx)' },
  { key: 'pdf', label: 'PDF à imprimer' },
];

/**
 * Menu « Exporter » d'une liste (SPEC 011.2, BO-PC-Caisse) : deux formats et le nombre de lignes concernées. Simple
 * panneau dépliant (`aria-expanded`), pas un menu applicatif : Tab parcourt les deux boutons. Échap ou un clic ailleurs
 * le ferme.
 */
@Component({
  selector: 'ui-data-list-export',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative flex items-center',
    '(document:click)': 'clickedOutside($event)',
    '(keydown.escape)': 'escape($event)',
    '(focusout)': 'left($event)',
  },
  template: `
    <button
      #toggle
      type="button"
      data-list-export
      class="inline-flex h-9 items-center gap-2 rounded-[10px] border border-button-line bg-white px-3.5 text-[14px] font-medium whitespace-nowrap text-navy hover:bg-sand @max-[641px]/list:gap-1 @max-[641px]/list:px-2 aria-disabled:opacity-45"
      [attr.title]="busy() ? 'Export en cours…' : 'Exporter'"
      [attr.aria-expanded]="open()"
      [attr.aria-disabled]="busy() || null"
      (click)="!busy() && open.set(!open())"
    >
      <ui-icon name="download" [size]="17" />
      <span class="@max-[641px]/list:sr-only">{{ busy() ? 'Export en cours…' : 'Exporter' }}</span>
      <ui-icon name="chevron" [size]="14" class="rotate-90" />
    </button>
    @if (open()) {
      <div
        role="group"
        aria-label="Exporter la liste"
        class="absolute end-0 top-[42px] z-10 flex w-[250px] flex-col rounded-xl border border-line bg-white p-1.5 shadow-xl"
      >
        @for (f of formats(); track f.key) {
          <button type="button" [class]="item" (click)="choose(f.key)">{{ f.label }}</button>
        }
        <p class="px-3.5 pt-1.5 pb-2 text-[13px] text-gray" data-list-export-note>{{ note() }}</p>
      </div>
    }
  `,
})
export class UiDataListExport {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly toggle = viewChild.required<ElementRef<HTMLButtonElement>>('toggle');

  readonly total = input.required<number>();
  readonly selectedCount = input(0);
  readonly busy = input(false);
  readonly formats = input<ListExportChoice[]>(EXPORT_CHOICES);
  readonly export = output<ListExportFormat>();

  protected readonly open = signal(false);
  protected readonly item =
    'flex h-10 items-center rounded-[10px] px-3.5 text-start text-[14px] font-medium text-navy hover:bg-sand';

  protected readonly note = computed(() => {
    const selected = this.selectedCount();
    if (selected) {
      return selectionLabel(selected);
    }
    const total = this.total();
    return `${NUMBER.format(total)} ${total > 1 ? 'lignes' : 'ligne'}, filtres compris`;
  });

  protected choose(format: ListExportFormat): void {
    this.open.set(false);
    this.toggle().nativeElement.focus();
    this.export.emit(format);
  }

  protected escape(event: Event): void {
    if (this.open()) {
      // La fiche ouverte à côté ne se ferme pas du même coup.
      event.stopPropagation();
      this.open.set(false);
      this.toggle().nativeElement.focus();
    }
  }

  protected clickedOutside(event: Event): void {
    if (this.open() && !event.composedPath().includes(this.host.nativeElement)) {
      this.open.set(false);
    }
  }

  protected left(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (next instanceof Node && !this.host.nativeElement.contains(next)) {
      this.open.set(false);
    }
  }
}

/** « 1 ligne sélectionnée », « 12 lignes sélectionnées ». */
export function selectionLabel(count: number): string {
  return count > 1 ? `${NUMBER.format(count)} lignes sélectionnées` : `${count} ligne sélectionnée`;
}
