import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { UiIcon } from '../icon/icon';
import { ListPageSize } from './data-list.models';

const NUMBER = new Intl.NumberFormat('fr-FR');

/** Numéros affichés : tous jusqu'à 7 pages, sinon la première, la dernière et les voisines ; `null` = « … ». */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  const numbers: (number | null)[] = [];
  for (let i = 0; i < pages; i++) {
    if (pages <= 7 || i === 0 || i === pages - 1 || Math.abs(i - page) <= 1) {
      numbers.push(i);
    } else if (numbers.at(-1) !== null) {
      numbers.push(null);
    }
  }
  return numbers;
}

/**
 * Pied d'une liste (SPEC 011.2, BO-PC-Caisse) : lignes affichées, nombre de lignes par page et pagination. Un bouton
 * sans effet est `aria-disabled` plutôt que `disabled` : il garde le focus clavier en bout de liste.
 */
@Component({
  selector: 'ui-data-list-pager',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex h-[50px] shrink-0 items-center gap-3.5 @max-[641px]/list:gap-2 border-t border-line px-3.5 text-[13px] text-gray',
  },
  template: `
    <span class="whitespace-nowrap tabular-nums" data-list-range>{{ range() }}</span>
    <label class="flex items-center gap-2 whitespace-nowrap">
      <span class="@max-[641px]/list:sr-only">Lignes</span>
      <select
        aria-label="Lignes par page"
        class="h-[34px] rounded-[9px] border border-field-line bg-white px-2 text-[14px] text-ink"
        (change)="choose($event)"
      >
        <option value="auto" [selected]="pageSize() === 'auto'">Auto ({{ fit() }})</option>
        @for (size of sizes; track size) {
          <option [value]="size" [selected]="pageSize() === size">{{ size }}</option>
        }
      </select>
    </label>
    <span class="grow"></span>
    <nav aria-label="Pagination" class="flex items-center gap-0.5 text-[14px] text-ink">
      <button
        type="button"
        aria-label="Première page"
        [class]="button"
        [attr.aria-disabled]="first() || null"
        (click)="go(0)"
      >
        <ui-icon name="chevron-double" [size]="16" class="rotate-180 rtl:rotate-0" />
      </button>
      <button
        type="button"
        aria-label="Page précédente"
        [class]="button"
        [attr.aria-disabled]="first() || null"
        (click)="go(page() - 1)"
      >
        <ui-icon name="chevron" [size]="16" class="rotate-180 rtl:rotate-0" />
      </button>
      @for (n of numbers(); track $index) {
        @if (n === null) {
          <span class="min-w-[34px] text-center text-gray @max-[641px]/list:hidden">
            <span aria-hidden="true">…</span><span class="sr-only">Pages masquées</span>
          </span>
        } @else {
          <button
            type="button"
            [attr.aria-label]="'Page ' + (n + 1)"
            [attr.aria-current]="n === page() ? 'page' : null"
            [class]="n === page() ? current : button + ' @max-[641px]/list:hidden'"
            (click)="go(n)"
          >
            {{ n + 1 }}
          </button>
        }
      }
      <button
        type="button"
        aria-label="Page suivante"
        [class]="button"
        [attr.aria-disabled]="last() || null"
        (click)="go(page() + 1)"
      >
        <ui-icon name="chevron" [size]="16" class="rtl:rotate-180" />
      </button>
      <button
        type="button"
        aria-label="Dernière page"
        [class]="button"
        [attr.aria-disabled]="last() || null"
        (click)="go(pages() - 1)"
      >
        <ui-icon name="chevron-double" [size]="16" class="rtl:rotate-180" />
      </button>
    </nav>
  `,
})
export class UiDataListPager {
  readonly total = input.required<number>();
  /** Page affichée, dès 0. */
  readonly page = input.required<number>();
  /** Lignes par page réellement appliquées. */
  readonly rows = input.required<number>();
  readonly pageSize = input.required<ListPageSize>();
  /** Lignes qui tiennent à l'écran, rappelées dans « Auto (8) ». */
  readonly fit = input.required<number>();
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<ListPageSize>();

  protected readonly sizes = [10, 25, 50] as const;
  private readonly base =
    'inline-flex h-[34px] min-w-[34px] items-center justify-center rounded-lg px-2 tabular-nums ';
  protected readonly button =
    this.base + 'hover:bg-sand aria-disabled:cursor-default aria-disabled:opacity-35';
  protected readonly current = this.base + 'bg-navy font-semibold text-white';

  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.rows())));
  protected readonly first = computed(() => this.page() <= 0);
  protected readonly last = computed(() => this.page() >= this.pages() - 1);
  protected readonly numbers = computed(() => pageNumbers(this.page(), this.pages()));
  protected readonly range = computed(() => rangeLabel(this.page(), this.rows(), this.total()));

  protected go(page: number): void {
    if (page >= 0 && page < this.pages() && page !== this.page()) {
      this.pageChange.emit(page);
    }
  }

  protected choose(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.pageSizeChange.emit(value === 'auto' ? 'auto' : (Number(value) as ListPageSize));
  }
}

/** « 1 à 10 sur 52 », ou « 0 résultat ». */
export function rangeLabel(page: number, rows: number, total: number): string {
  if (total === 0) {
    return '0 résultat';
  }
  const start = page * rows + 1;
  const end = Math.min(start + rows - 1, total);
  return `${NUMBER.format(start)} à ${NUMBER.format(end)} sur ${NUMBER.format(total)}`;
}
